import { ARCHIVE } from "@/consts";

export function relativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const minutes = Math.round(diffMs / 60000);
  const formatter = new Intl.RelativeTimeFormat("es-CO", { numeric: "auto" });
  if (Math.abs(minutes) < 60) return formatter.format(-minutes, "minute");
  const hours = Math.round(minutes / 60);
  if (Math.abs(hours) < 24) return formatter.format(-hours, "hour");
  return formatter.format(-Math.round(hours / 24), "day");
}

/**
 * Same as `relativeTime`, but with seconds in the first minute.
 *
 * `relativeTime` rounds to minutes and returns "este minuto", fine for a report
 * from a while ago but not for a freshness counter: whoever looks at the badge
 * after reloading wants to see the number run. Floored to one second, since
 * "hace 0 segundos" reads as an error.
 */
export function relativeTimeExact(iso: string): string {
  const seconds = Math.round((Date.now() - new Date(iso).getTime()) / 1000);
  if (seconds < 60) {
    const formatter = new Intl.RelativeTimeFormat("es-CO", {
      numeric: "always",
    });
    return formatter.format(-Math.max(seconds, 1), "second");
  }
  return relativeTime(iso);
}

/**
 * The date and time, written out. The only function in this file that does not
 * count backwards, and it exists for one reason: the cut of an official
 * balance.
 *
 * Everything else here is relative because everything else belongs to the site:
 * a report from three hours ago, a point nobody has confirmed since yesterday.
 * A quoted figure is different: "hace 2 días" cannot be compared against the
 * source's bulletin or another cut, and those numbers are read precisely to
 * compare them. The time is included because the UNGRD publishes more than one
 * balance the same day.
 */
export function absoluteTime(iso: string): string {
  return new Intl.DateTimeFormat("es-CO", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(iso));
}

/**
 * From here on the data stops being reliable. Six hours is a full shift: in an
 * emergency the site has already changed hands, needs and sometimes status
 * without anyone touching it on the page.
 */
export const STALE_HOURS = 6;

export function hoursSince(iso: string): number {
  return (Date.now() - new Date(iso).getTime()) / 3_600_000;
}

export function isStale(iso: string): boolean {
  if (ARCHIVE) return false;
  return hoursSince(iso) >= STALE_HOURS;
}

/**
 * How long "just arrived" lasts. One hour separates what happened while someone
 * had the page open from what was already there when they arrived.
 */
export const FRESH_HOURS = 1;

export function isFresh(iso: string): boolean {
  return hoursSince(iso) < FRESH_HOURS;
}

export function newestIso(...dates: Array<string | null | undefined>): string {
  let best = "";
  for (const date of dates) {
    if (!date) continue;
    if (!best || Date.parse(date) > Date.parse(best)) best = date;
  }
  return best;
}

/**
 * Repaints the `[data-time]` every minute without rebuilding the list. A "hace
 * 2 minutos" frozen for half an hour is worse than showing nothing: it says
 * the data is fresh when it no longer is.
 *
 * In the same pass it turns off the `[data-fresh]`, the "just arrived" notices:
 * same clock, and without this a point would stay lit all afternoon in a tab
 * nobody touched again.
 */
export function startTimeTicker(): void {
  setInterval(() => {
    for (const el of document.querySelectorAll<HTMLElement>("[data-time]")) {
      const iso = el.dataset.time;
      if (!iso) continue;
      const prefix = el.dataset.timePrefix ?? "";
      el.textContent = `${prefix}${relativeTime(iso)}`;
    }
    for (const el of document.querySelectorAll<HTMLElement>("[data-fresh]")) {
      const iso = el.dataset.fresh;
      if (!iso) continue;
      el.hidden = !isFresh(iso);
    }
  }, 60_000);
}

export function paintTime(el: HTMLElement, iso: string, prefix = ""): void {
  el.dataset.time = iso;
  if (prefix) el.dataset.timePrefix = prefix;
  el.textContent = `${prefix}${relativeTime(iso)}`;
}
