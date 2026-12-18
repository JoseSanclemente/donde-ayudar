/**
 * Turns the list of reported buildings into the zones the map draws.
 *
 *   node scripts/build-affected-zones.mjs
 *
 * Reads `data/affected-addresses.txt`, locates each address, merges nearby ones
 * and writes `public/geo/affected-zones.json`.
 *
 * Deliberately not run in the build: publishing must not depend on Nominatim
 * answering, and the result is checked by eye against the source map before
 * committing.
 *
 * Merging is not an optimization, it is what makes the data publishable. The
 * source warns that being on the map does not imply structural damage, and one
 * point per address would say exactly that about a specific building. For the
 * same reason the centroid is rounded to three decimals: a published circle
 * cannot be traced back to its address.
 *
 * Data (c) OpenStreetMap contributors, ODbL.
 */
import { readFile, writeFile } from "node:fs/promises";
import { registerHooks } from "node:module";

registerHooks({
  resolve(specifier, context, next) {
    try {
      return next(specifier, context);
    } catch (error) {
      if (!specifier.startsWith(".")) throw error;
      return next(`${specifier}.ts`, context);
    }
  },
});

const { parseAddress } = await import("../src/scripts/address.ts");
const { locate } = await import("../src/scripts/grid.ts");
const { project } = await import("../src/scripts/geo-index.ts");

const SOURCE = new URL("../data/affected-addresses.txt", import.meta.url);
const CACHE = new URL("../data/affected-geocache.json", import.meta.url);
const STREETS = new URL("../public/geo/streets.json", import.meta.url);
const OUT = new URL("../public/geo/affected-zones.json", import.meta.url);

const ENDPOINT = "https://nominatim.openstreetmap.org/search";

const VIEWBOX = "-76.62,3.52,-76.44,3.32";

const MIN_INTERVAL_MS = 1100;

const CLUSTER_M = 500;
/**
 * No zone goes below this.
 *
 * This number decides whether this is a map of zones or of buildings. At 250 m a
 * lone report was a two-block circle centered on the address: centroid rounding
 * is pointless if the radius is as small as the error it adds. At 400 m the
 * point can be anywhere in the circle, which is what the source says about it.
 */
const MIN_RADIUS_M = 400;

const PADDING_M = 150;
/**
 * Two zones with the same label closer than this are one.
 *
 * Distance alone is not enough: El Refugio came out as two circles 612 m apart,
 * overlapping on screen with the same label, so tapping either answered
 * "El Refugio · 1 reporte" twice. Same neighborhood means same zone; raising
 * `CLUSTER_M` to join them merged half the city center into one blob.
 */
const MERGE_LABEL_M = 1200;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * One entry per line, fields separated by `|`:
 *
 *   A12 | Carrera 39 # 4-21 | colapso | San Fernando | 3.421,-76.545
 *
 * The sector is optional and hand-written: deriving it from geocoding could put
 * a wrong neighborhood name on data that already carries caveats. The
 * coordinate is also optional and overrides everything else.
 *
 * `#` starts a comment in the last two fields but not in the address, where it
 * is part of the street notation.
 */
const uncomment = (field) => field.split("#")[0].trim();

async function readSource() {
  const text = await readFile(SOURCE, "utf8");
  const entries = [];

  for (const [index, raw] of text.split(/\r?\n/).entries()) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;

    const fields = line.split("|").map((field) => field.trim());
    const code = fields[0];
    const address = fields[1];
    const severity = fields[2] || "afectacion";
    const sector = uncomment(fields[3] ?? "");
    const coords = uncomment(fields[4] ?? "");

    if (!code || !address) {
      throw new Error(`Línea ${index + 1}: faltan campos — "${line}"`);
    }
    if (severity !== "colapso" && severity !== "afectacion") {
      throw new Error(
        `Línea ${index + 1}: el tercer campo es "colapso" o "afectacion", no "${severity}"`,
      );
    }

    let manual = null;
    if (coords) {
      const [lat, lng] = coords.split(",").map(Number);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
        throw new Error(
          `Línea ${index + 1}: coordenada ilegible — "${coords}"`,
        );
      }
      manual = { lat, lng };
    }

    entries.push({ code, address, severity, sector, manual });
  }

  return entries;
}

/**
 * The index `geo-index.ts` builds in the browser, but from disk: there it is
 * fetched over HTTP with an absolute path that does not exist in Node.
 */
async function loadStreetIndex() {
  const index = new Map();
  for (const [name, points] of JSON.parse(await readFile(STREETS, "utf8"))) {
    const projected = points.map(([lat, lon]) => project(lat, lon));
    const existing = index.get(name);
    if (existing) existing.push(projected);
    else index.set(name, [projected]);
  }
  return index;
}

/**
 * `locateStreet` is not a level on purpose: it returns the midpoint of the
 * street across the whole city, which puts a zone on blocks that reported
 * nothing. Here it is either a corner or the caller asks elsewhere.
 */
function fromGrid(address, streets) {
  const parsed = parseAddress(address);
  if (!parsed) return null;
  const located = locate(parsed, streets);
  return located ? { lat: located.lat, lng: located.lng } : null;
}

async function readCache() {
  try {
    return JSON.parse(await readFile(CACHE, "utf8"));
  } catch {
    return {};
  }
}

let lastRequestAt = 0;

async function fromNominatim(query) {
  const elapsed = Date.now() - lastRequestAt;
  if (elapsed < MIN_INTERVAL_MS) await sleep(MIN_INTERVAL_MS - elapsed);
  lastRequestAt = Date.now();

  const url = new URL(ENDPOINT);
  url.searchParams.set("q", `${query}, Cali, Valle del Cauca, Colombia`);
  url.searchParams.set("format", "jsonv2");
  url.searchParams.set("limit", "1");
  url.searchParams.set("countrycodes", "co");
  url.searchParams.set("viewbox", VIEWBOX);

  const response = await fetch(url, {
    headers: {
      "Accept-Language": "es",
      "User-Agent": "donde_ayudar_cali/0.1 (build-affected-zones)",
    },
  });
  if (!response.ok) {
    throw new Error(`Nominatim respondió ${response.status} para "${query}"`);
  }

  const [item] = await response.json();
  if (!item) return null;
  return { lat: Number(item.lat), lng: Number(item.lon) };
}

const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/**
 * Single linkage: an entry joins a group if it is within `CLUSTER_M` of any
 * member, not the center, so a row of reports along an avenue stays one zone
 * instead of splitting in three.
 */
function cluster(points) {
  const groups = [];
  const pending = [...points];

  while (pending.length > 0) {
    const group = [pending.pop()];
    let grew = true;
    while (grew) {
      grew = false;
      for (let i = pending.length - 1; i >= 0; i -= 1) {
        const candidate = pending[i];
        const near = group.some(
          (member) => distance(member.point, candidate.point) <= CLUSTER_M,
        );
        if (!near) continue;
        group.push(candidate);
        pending.splice(i, 1);
        grew = true;
      }
    }
    groups.push(group);
  }

  return groups;
}

/**
 * The zone label. Sectors come from the entries, never from the script.
 *
 * Up to two are named and the rest become "y alrededores": a zone covering three
 * neighborhoods must say so, and keeping only the majority hides the one someone
 * is looking for.
 */
function labelOf(group) {
  const counts = new Map();
  for (const { entry } of group) {
    if (!entry.sector) continue;
    counts.set(entry.sector, (counts.get(entry.sector) ?? 0) + 1);
  }
  if (counts.size === 0) return "Sector sin nombre";

  const sorted = [...counts].sort((a, b) => b[1] - a[1]).map(([name]) => name);
  if (sorted.length === 1) return sorted[0];
  if (sorted.length === 2) return `${sorted[0]} y ${sorted[1]}`;
  return `${sorted[0]}, ${sorted[1]} y alrededores`;
}

const centroidOf = (group) =>
  project(
    group.reduce((sum, { coords }) => sum + coords.lat, 0) / group.length,
    group.reduce((sum, { coords }) => sum + coords.lng, 0) / group.length,
  );

function mergeByLabel(groups) {
  const merged = [];
  for (const group of groups) {
    const twin = merged.find(
      (candidate) =>
        labelOf(candidate) === labelOf(group) &&
        distance(centroidOf(candidate), centroidOf(group)) <= MERGE_LABEL_M,
    );
    if (twin) twin.push(...group);
    else merged.push([...group]);
  }
  return merged;
}

function toZone(group) {
  const lat =
    group.reduce((sum, { coords }) => sum + coords.lat, 0) / group.length;
  const lng =
    group.reduce((sum, { coords }) => sum + coords.lng, 0) / group.length;
  const centre = project(lat, lng);
  const spread = Math.max(...group.map(({ point }) => distance(point, centre)));

  return [
    Number(lat.toFixed(3)),
    Number(lng.toFixed(3)),
    Math.round(Math.max(MIN_RADIUS_M, spread + PADDING_M) / 10) * 10,
    group.length,
    group.filter(({ entry }) => entry.severity === "colapso").length,
    labelOf(group),
  ];
}

const entries = await readSource();
if (entries.length === 0) {
  console.error("data/affected-addresses.txt no tiene ninguna entrada.");
  process.exit(1);
}
console.log(`${entries.length} direcciones en la lista.\n`);

const streets = await loadStreetIndex();
const cache = await readCache();
const located = [];
const failed = [];
const tally = { manual: 0, malla: 0, nominatim: 0 };

for (const entry of entries) {
  let coords = entry.manual;
  let level = "manual";

  if (!coords) {
    coords = fromGrid(entry.address, streets);
    level = "malla";
  }

  if (!coords) {
    const query = entry.sector
      ? `${entry.address}, ${entry.sector}`
      : entry.address;
    if (!(query in cache)) cache[query] = await fromNominatim(query);
    coords = cache[query];
    level = "nominatim";
  }

  const at = coords
    ? `${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}`
    : "—";
  console.log(
    `  ${entry.code.padEnd(4)} ${(coords ? level : "SIN UBICAR").padEnd(10)} ${at.padEnd(22)} ${entry.address}`,
  );

  if (!coords) {
    failed.push(entry);
    continue;
  }
  tally[level] += 1;
  located.push({ entry, coords, point: project(coords.lat, coords.lng) });
}

await writeFile(CACHE, `${JSON.stringify(cache, null, 2)}\n`);

console.log(
  `\nMalla ${tally.malla} · Nominatim ${tally.nominatim} · a mano ${tally.manual}`,
);

if (failed.length > 0) {
  console.error(`\n${failed.length} sin ubicar:`);
  for (const entry of failed)
    console.error(`  ${entry.code} — ${entry.address}`);
  console.error(
    "\nCorregí la dirección en la lista, o poné la coordenada en el quinto campo.",
  );
  process.exit(1);
}

const zones = mergeByLabel(cluster(located)).map(toZone);
zones.sort((a, b) => b[3] - a[3]);

await writeFile(OUT, `${JSON.stringify(zones)}\n`);

console.log(`\n${zones.length} zonas:`);
for (const [lat, lng, radius, reports, collapses, label] of zones) {
  console.log(
    `  ${label} — ${reports} ${reports === 1 ? "reporte" : "reportes"} (${collapses} colapso), radio ${radius} m, ${lat}, ${lng}`,
  );
}
console.log(`\nEscrito en public/geo/affected-zones.json`);
