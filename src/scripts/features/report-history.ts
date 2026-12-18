import {
  distanceMeters,
  groupZones,
  type ReportGroup,
} from "@/scripts/cluster";
import {
  getReports,
  onChange,
  reportFreshAt,
  type Report,
} from "@/scripts/data/reports";
import { onUpdates } from "@/scripts/data/updates";
import { readCachedCoords, type Coords } from "@/scripts/geolocation";
import { isRetired } from "@/scripts/status";
import { $, scheduleRender } from "@/scripts/ui/dom";
import { paintTime } from "@/scripts/ui/time";
import { prefillReport } from "@/scripts/features/report-form";
import { getUserCoords } from "@/scripts/features/user-location";

/**
 * The already-reported places the need form offers — the JavaScript half of
 * `src/components/ReportHistory.astro`.
 *
 * Comes from the already-loaded store: no report is deleted from the database, so
 * grouping by proximity without filtering retired ones returns every place ever
 * reported. Hence `groupZones` and not `groupReports`.
 *
 * The whole card is the button and does one thing: copy the location to the form.
 * No loose actions inside the card — this is read at a glance while looking for a
 * known address, and a two-button card forces a decision before the place is
 * recognized. What does change is what the card says depending on whether the
 * point is still on the map, because restoring an old report and confirming a
 * current one are not the same.
 */

const MAX_ZONES = 6;

type Zone = {
  group: ReportGroup;

  distanceM: number | null;

  live: Report | null;
};

function isLive(report: Report): boolean {
  return !isRetired(report.status, report.statusAt, reportFreshAt(report));
}

/**
 * Live position first, saved one after: here «a 300 m» is written, not a «you
 * are here» drawn, so last visit's coordinate works just as well and arrives
 * without waiting for permission. With `null` no distance is written — which
 * places are offered does not change.
 */
function anchor(): Coords | null {
  return getUserCoords() ?? readCachedCoords();
}

/**
 * The most recent, not filtered by proximity. Distance is shown but does not
 * decide: cutting by radius empties the list without saying why as soon as the
 * viewer is far away — or the location permission returns something odd — and a
 * list called «recientes» that sometimes does not appear is worse than one that
 * offers a place ten blocks away.
 */
function pickZones(): Zone[] {
  const at = anchor();

  return groupZones(getReports(), reportFreshAt)
    .sort((a, b) => Date.parse(b.latestAt) - Date.parse(a.latestAt))
    .slice(0, MAX_ZONES)
    .map((group) => ({
      group,
      distanceM: at ? distanceMeters(at, group) : null,
      live: group.reports.find(isLive) ?? null,
    }));
}

function formatDistance(meters: number): string {
  return meters < 1000
    ? `a ${Math.round(meters)} m`
    : `a ${(meters / 1000).toFixed(1)} km`;
}

export function initReportHistory(): void {
  const section = $<HTMLDetailsElement>("report-history");
  const count = $<HTMLSpanElement>("report-history-count");
  const list = $<HTMLUListElement>("report-history-list");

  function buildZoneItem(zone: Zone, index: number): HTMLLIElement {
    const { group, live } = zone;
    const item = document.createElement("li");

    const card = document.createElement("button");
    card.type = "button";
    card.className =
      "block w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-left transition hover:border-red-400 hover:bg-red-50/40 focus:outline-none focus:ring-2 focus:ring-red-300";
    card.style.opacity = String(Math.max(0.5, 1 - index * 0.1));
    item.append(card);

    if (group.lead.placeName) {
      const place = document.createElement("p");
      place.className = "text-xs text-slate-600";
      place.textContent = group.lead.placeName;
      card.append(place);
    }

    const title = document.createElement("p");
    title.className = "text-sm font-semibold text-slate-900";
    title.textContent = group.lead.name;
    card.append(title);

    const meta = document.createElement("p");
    meta.className =
      "mt-0.5 flex flex-wrap items-center gap-x-2 text-[11px] text-slate-500";

    const time = document.createElement("span");
    paintTime(time, group.latestAt, "Actualizado ");
    meta.append(time);

    if (zone.distanceM !== null) {
      const distance = document.createElement("span");
      distance.textContent = formatDistance(zone.distanceM);
      meta.append(distance);
    }

    if (!live) {
      const badge = document.createElement("span");
      badge.className = "font-medium text-amber-600";
      badge.textContent = "ya no está en el mapa";
      meta.append(badge);
    }

    card.append(meta);

    card.addEventListener("click", () => {
      prefillReport({
        name: group.lead.name,
        placeName: group.lead.placeName,
        lat: group.lead.lat,
        lng: group.lead.lng,
      });

      section.open = false;
    });

    return item;
  }

  function render(): void {
    const zones = pickZones();
    list.replaceChildren(...zones.map(buildZoneItem));
    count.textContent = zones.length > 0 ? String(zones.length) : "";
    section.hidden = zones.length === 0;
  }

  const scheduled = scheduleRender(render);
  onChange(scheduled);

  onUpdates(scheduled);

  render();
}
