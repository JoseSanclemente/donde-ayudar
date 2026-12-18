/**
 * Computes a point from the street grid.
 *
 * OSM has numbering for barely 1,086 buildings in all of Cali (~0.1%), so
 * searching the address almost never works. But it has the full street map, and
 * Colombian nomenclature says where the point is: at the crossing of two
 * streets, so many meters from the corner. That can be computed.
 *
 * Measured against those 1,086 real addresses as reference:
 * median 24 m, p75 86 m, p90 241 m; 65% under 50 m.
 */
import type { CaliAddress } from "@/scripts/address";
import {
  unproject,
  type Point,
  type Polyline,
  type StreetIndex,
} from "@/scripts/geo-index";

const MAX_CORNER_MISS = 80;

/**
 * Many Cali streets are cut in OSM and never touch. With this margin the
 * corner still works, though the point is much less reliable.
 */
const LOOSE_CORNER_MISS = 250;

const MIN_BLOCK = 40;
const MAX_BLOCK = 300;

/**
 * A plate above this almost always means the chosen block is wrong, not that
 * one must walk half a kilometer.
 */
const MAX_PLACA = 200;

export type Located = {
  lat: number;
  lng: number;

  corner: { lat: number; lng: number };

  via: string;
  cross: string;

  cornerMiss: number;

  block: number | null;
};

const distance = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);

function projectOnSegment(p: Point, a: Point, b: Point): [Point, number] {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const lengthSquared = dx * dx + dy * dy;
  if (lengthSquared === 0) return [a, distance(p, a)];

  const t = Math.max(
    0,
    Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / lengthSquared),
  );
  const closest: Point = [a[0] + t * dx, a[1] + t * dy];
  return [closest, distance(p, closest)];
}

type Corner = { point: Point; way: Polyline; segment: number; miss: number };

/**
 * One corner per street segment: the segment point closest to the crossing
 * street. Projected onto the segment instead of the nearest vertex: that detail
 * alone drops the median error from 66 m to 27 m.
 */
function findCorners(
  via: Polyline[],
  cross: Polyline[],
  tolerance: number,
): Corner[] {
  const corners: Corner[] = [];

  for (const way of via) {
    let best: Corner | null = null;
    for (let i = 0; i < way.length - 1; i++) {
      for (const other of cross) {
        for (const vertex of other) {
          const [point, miss] = projectOnSegment(vertex, way[i], way[i + 1]);
          if (!best || miss < best.miss)
            best = { point, way, segment: i, miss };
        }
      }
    }
    if (best && best.miss <= tolerance) corners.push(best);
  }

  return corners.sort((a, b) => a.miss - b.miss);
}

function walk(
  way: Polyline,
  segment: number,
  start: Point,
  metres: number,
  forward: boolean,
): Point {
  let position = start;
  let remaining = metres;

  const step = forward ? 1 : -1;
  for (
    let i = forward ? segment + 1 : segment;
    i >= 0 && i < way.length;
    i += step
  ) {
    const next = way[i];
    const length = distance(position, next);
    if (length >= remaining) {
      const t = length === 0 ? 0 : remaining / length;
      return [
        position[0] + (next[0] - position[0]) * t,
        position[1] + (next[1] - position[1]) * t,
      ];
    }
    remaining -= length;
    position = next;
  }

  return position;
}

function neighbour(name: string, delta: number): string | null {
  const match = /^(.*?)(\d+)([A-Z]?)(.*)$/.exec(name);
  if (!match) return null;
  const [, prefix, number, , suffix] = match;
  const next = Number(number) + delta;
  if (next < 1) return null;

  return `${prefix}${next}${suffix}`.replace(/\s+/g, " ").trim();
}

/**
 * "Calle 13" names segments spread over 20 km: one downtown and one in the
 * east, both crossing a real "Carrera 32". The corner alone does not break the
 * tie, but Cali numbering is monotonic at city scale: the street number
 * predicts longitude (r=0.94) and the avenue number latitude (r=-0.995). That
 * tells which zone the address should fall in.
 */
type GridModel = { calle: Map<number, number>; carrera: Map<number, number> };

const models = new WeakMap<StreetIndex, GridModel>();

const median = (values: number[]) =>
  values.sort((a, b) => a - b)[Math.floor(values.length / 2)];

/** "Calle 13", "Avenida Carrera 15" to family and number. No cardinal: north
 * and west number separately and mixing them would break the model. */
function classify(name: string): { calleLike: boolean; number: number } | null {
  const match =
    /^(Avenida Calle|Avenida Carrera|Calle|Carrera|Diagonal|Transversal) (\d+)$/.exec(
      name,
    );
  if (!match) return null;
  return {
    calleLike: /Calle|Diagonal/.test(match[1]),
    number: Number(match[2]),
  };
}

function gridModel(index: StreetIndex): GridModel {
  const cached = models.get(index);
  if (cached) return cached;

  const calle = new Map<number, number[]>();
  const carrera = new Map<number, number[]>();

  for (const [name, ways] of index) {
    const parsed = classify(name);
    if (!parsed || parsed.number > 130) continue;

    const axis = parsed.calleLike ? 0 : 1;
    const bucket = parsed.calleLike ? calle : carrera;
    const values = bucket.get(parsed.number) ?? [];
    for (const way of ways) for (const point of way) values.push(point[axis]);
    bucket.set(parsed.number, values);
  }

  const collapse = (bucket: Map<number, number[]>) =>
    new Map([...bucket].map(([number, values]) => [number, median(values)]));

  const model: GridModel = {
    calle: collapse(calle),
    carrera: collapse(carrera),
  };
  models.set(index, model);
  return model;
}

function positionOf(axis: Map<number, number>, number: number): number | null {
  const exact = axis.get(number);
  if (exact !== undefined) return exact;

  let below: [number, number] | null = null;
  let above: [number, number] | null = null;
  for (const entry of axis) {
    if (entry[0] < number && (!below || entry[0] > below[0])) below = entry;
    if (entry[0] > number && (!above || entry[0] < above[0])) above = entry;
  }
  if (!below || !above) return below?.[1] ?? above?.[1] ?? null;

  const t = (number - below[0]) / (above[0] - below[0]);
  return below[1] + (above[1] - below[1]) * t;
}

function predict(via: string, cross: string, index: StreetIndex): Point | null {
  const model = gridModel(index);
  const a = classify(via.replace(/[A-Z]?( Bis)?$/, ""));
  const b = classify(cross.replace(/[A-Z]?( Bis)?$/, ""));
  if (!a || !b || a.calleLike === b.calleLike) return null;

  const [calle, carrera] = a.calleLike ? [a, b] : [b, a];
  const x = positionOf(model.calle, calle.number);
  const y = positionOf(model.carrera, carrera.number);
  return x === null || y === null ? null : [x, y];
}

const MAX_PREDICTION_MISS = 2500;

function waysFor(
  names: string[],
  index: StreetIndex,
): [string, Polyline[]] | null {
  for (const name of names) {
    const ways = index.get(name);
    if (ways) return [name, ways];
  }
  return null;
}

/**
 * Direction in which numbering grows and, along the way, the block length:
 * find the next crossing (avenue N+1) on the same segment and walk toward it.
 * If none exists, the previous one works with the direction reversed.
 */
function orient(
  corner: Corner,
  crossName: string,
  index: StreetIndex,
): { forward: boolean; block: number | null } {
  for (const [delta, sign] of [
    [1, 1],
    [-1, -1],
  ] as const) {
    const name = neighbour(crossName, delta);
    const ways = name ? index.get(name) : undefined;
    if (!ways) continue;

    const [adjacent] = findCorners([corner.way], ways, Infinity);
    if (!adjacent) continue;

    const segment = corner.way[corner.segment + 1];
    const direction: Point = [
      segment[0] - corner.way[corner.segment][0],
      segment[1] - corner.way[corner.segment][1],
    ];
    const towards: Point = [
      adjacent.point[0] - corner.point[0],
      adjacent.point[1] - corner.point[1],
    ];
    const sameWay = direction[0] * towards[0] + direction[1] * towards[1] >= 0;

    return {
      forward: sign === 1 ? sameWay : !sameWay,
      block: distance(corner.point, adjacent.point),
    };
  }

  return { forward: true, block: null };
}

export function locate(
  address: CaliAddress,
  index: StreetIndex,
): Located | null {
  const via = waysFor(address.via, index);
  if (!via) return null;
  const [viaName, viaWays] = via;

  if (address.cross.length === 0 || address.placa === null) return null;

  for (const crossName of address.cross) {
    const crossWays = index.get(crossName);
    if (!crossWays) continue;

    let corners = findCorners(viaWays, crossWays, MAX_CORNER_MISS);
    if (corners.length === 0)
      corners = findCorners(viaWays, crossWays, LOOSE_CORNER_MISS);
    if (corners.length === 0) continue;

    const expected = predict(viaName, crossName, index);
    if (expected) {
      const plausible = corners.filter(
        (corner) => distance(corner.point, expected) <= MAX_PREDICTION_MISS,
      );
      if (plausible.length > 0) corners = plausible;
    }

    const metres = Math.min(address.placa, MAX_PLACA);
    let best: { score: number; located: Located } | null = null;

    for (const corner of corners.slice(0, 6)) {
      const { forward, block } = orient(corner, crossName, index);
      const point = walk(
        corner.way,
        corner.segment,
        corner.point,
        metres,
        forward,
      );

      let score = corner.miss;
      if (block === null) score += 150;
      else if (block < MIN_BLOCK || block > MAX_BLOCK) score += 200;
      if (expected) score += distance(corner.point, expected) / 10;

      if (best && score >= best.score) continue;
      best = {
        score,
        located: {
          ...unproject(point),
          corner: unproject(corner.point),
          via: viaName,
          cross: crossName,
          cornerMiss: corner.miss,
          block,
        },
      };
    }

    if (best) return best.located;
  }

  return null;
}

export function locateStreet(
  address: CaliAddress,
  index: StreetIndex,
): { lat: number; lng: number; via: string } | null {
  const via = waysFor(address.via, index);
  if (!via) return null;
  const [viaName, ways] = via;

  const longest = ways.reduce((a, b) => (b.length > a.length ? b : a));
  return {
    ...unproject(longest[Math.floor(longest.length / 2)]),
    via: viaName,
  };
}
