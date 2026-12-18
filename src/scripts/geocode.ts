/**
 * Resolves an address to a point in four tiers: the first to answer wins.
 *
 *   1. local address index: the building is mapped in OSM (rare: 1,086 in the
 *      whole city, ~0.1%)
 *   2. street-grid computation: the nomenclature says where the point falls
 *   3. Nominatim: for things searched by name ("Hospital Universitario")
 *   4. map click: the person resolves it, in `app.ts`
 *
 * Tiers 1 and 2 touch no network: they read the indexes in `public/geo/`. And
 * they cover Cali only. So when the address names another municipality
 * (`namesAnotherCity`), the cascade skips them: Yumbo nomenclature parses as
 * well as Cali's and resolving it against the Cali grid does not fail, it
 * returns a Cali point.
 *
 * Tier 3 is asked twice, once biased to Cali and once to the whole country.
 * The first to return anything wins, and the address tail decides the order.
 * Twice because a place written by name ("Lomitas, La Cumbre") leaves no tail
 * to read, and with "Cali" appended Nominatim returns zero: zero is the signal.
 * If neither finds the plate, the map click remains, the recommended path anyway.
 */
import {
  namesAnotherCity,
  parseAddress,
  type CaliAddress,
} from "@/scripts/address";
import {
  addressKey,
  loadAddresses,
  loadStreets,
  type AddressEntry,
} from "@/scripts/geo-index";
import { locate, locateStreet } from "@/scripts/grid";

export type GeocodeResult = {
  label: string;
  detail: string;
  lat: number;
  lng: number;
  /**
   * "exacta"     = the building is in OSM.
   * "calculada"  = point deduced from the corner and the plate meters.
   * "aproximada" = only the street could be located.
   */
  precision: "exacta" | "calculada" | "aproximada";
};

function fromEntry(entry: AddressEntry): GeocodeResult {
  return {
    label: entry.name || `${entry.street} # ${entry.number}`,
    detail: entry.name
      ? `${entry.street} # ${entry.number}`
      : "dirección mapeada en OSM",
    lat: entry.lat,
    lng: entry.lng,
    precision: "exacta",
  };
}

async function fromIndexes(address: CaliAddress): Promise<GeocodeResult[]> {
  const [addresses, streets] = await Promise.all([
    loadAddresses(),
    loadStreets(),
  ]);

  const number = address.label.split("#")[1]?.trim() ?? "";
  for (const via of address.via) {
    const entries = addresses.get(addressKey(via, number));
    if (entries) return entries.map(fromEntry);
  }

  const located = locate(address, streets);
  if (located) {
    return [
      {
        label: address.label,
        detail: `esquina con ${located.cross}, a ${address.placa} m`,
        lat: located.lat,
        lng: located.lng,
        precision: "calculada",
      },
    ];
  }

  const street = locateStreet(address, streets);
  if (street) {
    return [
      {
        label: street.via,
        detail: "solo se pudo ubicar la vía",
        lat: street.lat,
        lng: street.lng,
        precision: "aproximada",
      },
    ];
  }

  return [];
}

const ENDPOINT = "https://nominatim.openstreetmap.org/search";
const REVERSE_ENDPOINT = "https://nominatim.openstreetmap.org/reverse";

const VIEWBOX = "-76.62,3.52,-76.44,3.32";

const MIN_INTERVAL_MS = 1100;
let lastRequestAt = 0;

type NominatimItem = {
  display_name?: string;
  name?: string;
  lat?: string;
  lon?: string;
  category?: string;
  place_rank?: number;
  address?: Record<string, string | undefined>;
};

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function shortLabel(item: NominatimItem): { label: string; detail: string } {
  const address = item.address ?? {};
  const primary =
    item.name ||
    address.building ||
    address.amenity ||
    address.road ||
    (item.display_name ?? "").split(",")[0];

  const municipio = address.city || address.town || address.municipality;

  const context = [
    address.neighbourhood,
    address.suburb,
    address.city_district,
    municipio && !/^(santiago de )?cali$/i.test(municipio)
      ? municipio
      : undefined,
    address.postcode,
  ].filter(Boolean) as string[];

  return {
    label: primary || (item.display_name ?? ""),
    detail: context.join(" · "),
  };
}

/**
 * Waits the turn that Nominatim's usage policy requires.
 *
 * The queue is what makes the throttle a throttle: reading `lastRequestAt` bare,
 * two calls that start together (searching while the reverse lookup has not
 * returned) compute the same wait and leave together. The penalty is an IP
 * ban, and the IP is the one of whoever is viewing the map.
 */
let queue: Promise<void> = Promise.resolve();

function throttle(): Promise<void> {
  const turn = queue.then(async () => {
    const elapsed = Date.now() - lastRequestAt;
    if (elapsed < MIN_INTERVAL_MS) await wait(MIN_INTERVAL_MS - elapsed);
    lastRequestAt = Date.now();
  });
  queue = turn;
  return turn;
}

async function query(
  q: string,
  { preferCali, signal }: { preferCali: boolean; signal?: AbortSignal },
): Promise<NominatimItem[]> {
  await throttle();
  if (signal?.aborted) return [];

  const url = new URL(ENDPOINT);
  url.searchParams.set("q", q);
  url.searchParams.set("format", "jsonv2");
  url.searchParams.set("addressdetails", "1");
  url.searchParams.set("limit", "8");

  url.searchParams.set("countrycodes", "co");
  if (preferCali) url.searchParams.set("viewbox", VIEWBOX);

  const response = await fetch(url, {
    signal,
    headers: { "Accept-Language": "es" },
  });
  if (!response.ok) throw new Error(`Nominatim respondió ${response.status}`);
  const data = await response.json();
  return Array.isArray(data) ? (data as NominatimItem[]) : [];
}

function toResults(items: NominatimItem[]): GeocodeResult[] {
  return items
    .filter((item) => {
      const rank = item.place_rank ?? 0;
      return rank >= 16 && item.category !== "boundary";
    })
    .map((item) => {
      const { label, detail } = shortLabel(item);
      return {
        label,
        detail,
        lat: Number(item.lat),
        lng: Number(item.lon),
        precision: (item.place_rank ?? 0) >= 30 ? "exacta" : "aproximada",
      } satisfies GeocodeResult;
    })
    .filter((r) => r.label && Number.isFinite(r.lat) && Number.isFinite(r.lng));
}

const MAX_NAME = 120;

/**
 * The address of a point, to fill the field when the reporter uses their
 * location. Nominatim only: the local indexes go the other way (plate to
 * point) and reversing them needs another structure.
 *
 * OSM has few residential buildings in Cali, so often only the street comes
 * back. Still fine: the GPS already fixed the point, and the text stays
 * editable.
 *
 * Never throws: the caller already has the coordinates and cannot be left
 * without a form because the network fails.
 */
export async function reverseGeocode(
  coords: { lat: number; lng: number },
  signal?: AbortSignal,
): Promise<string | null> {
  try {
    await throttle();
    if (signal?.aborted) return null;

    const url = new URL(REVERSE_ENDPOINT);
    url.searchParams.set("lat", String(coords.lat));
    url.searchParams.set("lon", String(coords.lng));
    url.searchParams.set("format", "jsonv2");
    url.searchParams.set("addressdetails", "1");

    url.searchParams.set("zoom", "18");

    const response = await fetch(url, {
      signal,
      headers: { "Accept-Language": "es" },
    });
    if (!response.ok) return null;

    const item = (await response.json()) as NominatimItem;
    const address = item?.address ?? {};

    const via = address.road || item?.name;
    const calle = via
      ? address.house_number
        ? `${via} # ${address.house_number}`
        : via
      : null;

    const barrio = address.neighbourhood || address.suburb;
    const texto = [calle, barrio].filter(Boolean).join(", ");
    return texto ? texto.slice(0, MAX_NAME) : null;
  } catch {
    return null;
  }
}

export async function geocode(
  input: string,
  signal?: AbortSignal,
): Promise<GeocodeResult[]> {
  if (input.trim().length < 3) return [];

  const address = parseAddress(input);
  const otraCiudad = address ? namesAnotherCity(address) : false;

  if (address && !otraCiudad) {
    try {
      const results = await fromIndexes(address);
      if (results.length > 0 || signal?.aborted) return results;
    } catch (error) {
      console.warn("Índice local no disponible:", error);
    }
  }

  const cali = {
    q: `${input}, Cali, Valle del Cauca, Colombia`,
    preferCali: true,
  };
  const pais = { q: `${input}, Colombia`, preferCali: false };

  for (const { q, preferCali } of otraCiudad ? [pais, cali] : [cali, pais]) {
    if (signal?.aborted) return [];
    const results = toResults(await query(q, { preferCali, signal }));
    if (results.length > 0) return results;
  }

  return [];
}
