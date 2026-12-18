/**
 * Map filter catalog: what can be hidden and what it is called.
 *
 * Lives here and not in the feature for the same reason as `status.ts` and
 * `resources.ts`: the component that draws the checkboxes reads it to build
 * itself, and the feature reads it to know what exists. No Supabase or DOM domain.
 */
import type { CenterType } from "@/scripts/centers";

/**
 * A report is not a `Center`, but on the map they are the same question: which
 * pin. `afectada` is not one either and is not even a pin (it is the blot of
 * zones with damage reports), but it toggles from the same row, and that row is
 * the legend: the only place the layer says its name.
 */
export type MarkerKind = "reporte" | "afectada" | CenterType;

export type MapFilter = {
  kinds: Set<MarkerKind>;

  onlyActiveCenters: boolean;

  onlyRecentReports: boolean;
};

/**
 * Each type with its chip and shape.
 *
 * Classes are literal, as in `resources.ts` and `status.ts`: the Tailwind
 * scanner reads this file as plain text and an interpolated class never
 * compiles. `pin` is not Tailwind but `global.css`, where the drawing lives:
 * the same square, drop and little house as the map, and adding a type means
 * touching both sides.
 */
export type KindInfo = {
  id: MarkerKind;
  label: string;

  pin: string;
  /** The checked chip, in its marker color. When off, `ui/chip-group.ts` paints
   *  it, which is where the shape and the gray come from. */
  chipOn: string;
};

export const MARKER_KINDS: KindInfo[] = [
  {
    id: "reporte",
    label: "Reportes",
    pin: "filter-pin-reporte",
    chipOn: "border-red-300 bg-red-50 text-red-800",
  },
  {
    id: "afectada",
    label: "Zonas afectadas",
    pin: "filter-pin-afectada",
    chipOn: "border-orange-300 bg-orange-50 text-orange-800",
  },
  {
    id: "acopio",
    label: "Puntos de acopio",
    pin: "filter-pin-acopio",
    chipOn: "border-indigo-300 bg-indigo-50 text-indigo-800",
  },
  {
    id: "albergue",
    label: "Albergues",
    pin: "filter-pin-albergue",
    chipOn: "border-amber-300 bg-amber-50 text-amber-900",
  },
  {
    id: "sangre",
    label: "Bancos de sangre",
    pin: "filter-pin-sangre",
    chipOn: "border-rose-300 bg-rose-50 text-rose-800",
  },
  {
    id: "healthcare",
    label: "Atención médica",
    pin: "filter-pin-healthcare",
    chipOn: "border-blue-300 bg-blue-50 text-blue-800",
  },

  {
    id: "municipio",
    label: "Municipios que piden ayuda",
    pin: "filter-pin-municipio",
    chipOn: "border-red-800 bg-red-100 text-red-900",
  },
];

export const CENTER_KINDS = MARKER_KINDS.map(({ id }) => id).filter(
  (id): id is CenterType => id !== "reporte" && id !== "afectada",
);

/**
 * The map opens showing everything, except what is already off.
 *
 * `onlyActiveCenters` starts on because a gray square is a point that receives
 * nobody today, and the problem this filter solves is the number of pins.
 * `onlyRecentReports` starts off: nobody confirming a need in six hours does
 * not resolve it, and hiding it by default would answer it by erasing it.
 */
export const DEFAULT_MAP_FILTER: MapFilter = {
  kinds: new Set<MarkerKind>(MARKER_KINDS.map(({ id }) => id)),
  onlyActiveCenters: true,
  onlyRecentReports: false,
};

export function isDefaultFilter(filter: MapFilter): boolean {
  return (
    filter.kinds.size === MARKER_KINDS.length &&
    filter.onlyActiveCenters === DEFAULT_MAP_FILTER.onlyActiveCenters &&
    filter.onlyRecentReports === DEFAULT_MAP_FILTER.onlyRecentReports
  );
}
