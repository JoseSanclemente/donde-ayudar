/**
 * Catalog of a point's statuses. Lives apart from `resources.ts` because it is
 * not a need but a condition of the site: whether it can be reached, whether
 * it is urgent, whether they no longer receive anyone.
 *
 * Tailwind classes are literal, as in `resources.ts`: the scanner reads these
 * files as plain text and any interpolation goes uncompiled.
 */

import { ARCHIVE } from "@/consts";
import { hoursSince } from "@/scripts/ui/time";

export type ReportStatus = "activo" | "urgente" | "saturado" | "cerrado";

export type StatusInfo = {
  id: ReportStatus;

  label: string;
  chip: string;
  chipOn: string;

  card: string;
  /**
   * `true` = do not travel without confirming. It builds the banner and turns
   * the marker off: a saturated point stays on the map but stops asking for
   * people.
   */
  bloqueado: boolean;
};

export const STATUSES: StatusInfo[] = [
  {
    id: "activo",
    label: "Activo",
    chip: "border-slate-700 bg-slate-100 text-slate-700",
    chipOn: "border-slate-600 bg-slate-600 text-white",
    card: "border-slate-200 bg-white",
    bloqueado: false,
  },
  {
    id: "urgente",
    label: "Urgente",
    chip: "border-red-700 bg-red-50 text-red-700",
    chipOn: "border-red-600 bg-red-600 text-white",
    card: "border-red-200 bg-red-50",
    bloqueado: false,
  },
  {
    id: "saturado",
    label: "Saturado",
    chip: "border-amber-800 bg-amber-50 text-amber-800",
    chipOn: "border-amber-600 bg-amber-600 text-white",
    card: "border-amber-200 bg-amber-50",
    bloqueado: true,
  },
  {
    id: "cerrado",
    label: "Cerrado",
    chip: "border-slate-600 bg-slate-200 text-slate-600",
    chipOn: "border-slate-700 bg-slate-700 text-white",
    card: "border-slate-300 bg-slate-100",
    bloqueado: true,
  },
];

const BY_ID = new Map(STATUSES.map((s) => [s.id, s]));

export function statusInfo(id: string): StatusInfo {
  return BY_ID.get(id as ReportStatus) ?? STATUSES[0];
}

export function isStatus(value: unknown): value is ReportStatus {
  return typeof value === "string" && BY_ID.has(value as ReportStatus);
}

export function isBlocked(id: string): boolean {
  return statusInfo(id).bloqueado;
}

/**
 * What is painted on the map. A single value and not five clashing classes.
 *
 * Precedence says what wins when several things are true at once: "closed"
 * covers everything else because getting there is a wasted trip, and "covered"
 * outweighs "urgent" because an already-resolved urgent point must not keep
 * calling people.
 */
export type MarkerEstado = ReportStatus | "cubierto";

export function markerEstado(
  status: string,
  allCovered: boolean,
): MarkerEstado {
  if (status === "cerrado") return "cerrado";
  if (status === "saturado") return "saturado";
  if (allCovered) return "cubierto";
  if (status === "urgente") return "urgente";
  return "activo";
}

/**
 * How long a closed point stays visible after it was closed.
 *
 * Closing means the place needs nobody else, but somebody may already be on
 * their way: an hour is enough for them to reach the marker and read why it
 * went quiet. After that the pin is only noise competing with the live ones.
 */
export const RETIRE_HOURS = 1;

/**
 * How long a point stays visible with nobody touching it.
 *
 * A full day, so a need reported in the afternoon is still on the map the next
 * afternoon. A need is not less real because nobody walked past it overnight,
 * and retiring the pin does not answer it — it only hides it from whoever could
 * have. Anything anybody does about the point restarts the clock: writing a
 * novedad, marking a status, or reporting it in the first place.
 *
 * The same day a community collection point gets (`EXPIRY_HOURS` in
 * `centers.ts`): a need and the place answering it are read side by side, so
 * they age at the same rate. `isStale` turns the label amber at 6 h, so most of
 * that day already reads as unconfirmed.
 */
export const IDLE_HOURS = 24;

/**
 * Off the map and off the list: closed a while ago, or idle for too long.
 *
 * `freshAt` is the newest thing known about the point, and it is not computed
 * here: a novedad lives in another table, so whoever has both at hand blends
 * them and hands the result down — see `reportFreshAt` in `data/reports.ts`.
 * `statusAt` stays a separate argument because a closed point is measured from
 * the moment it was closed, not from the last novedad written about it.
 */
export function isRetired(
  status: ReportStatus,
  statusAt: string,
  freshAt: string,
): boolean {
  if (ARCHIVE) return false;
  if (status === "cerrado") return hoursSince(statusAt) >= RETIRE_HOURS;
  return hoursSince(freshAt) >= IDLE_HOURS;
}

export const LIST_FILTERS = [
  { id: null, label: "Todos" },
  { id: "urgente" as const, label: "Urgentes" },
  { id: "abiertos" as const, label: "Abiertos" },
];

export const DEFAULT_LIST_FILTER: string | null = ARCHIVE ? null : "urgente";
