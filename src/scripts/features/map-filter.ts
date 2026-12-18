import type { CenterType } from "@/scripts/centers";
import {
  CENTER_KINDS,
  DEFAULT_MAP_FILTER,
  isDefaultFilter,
  MARKER_KINDS,
  type MapFilter,
  type MarkerKind,
} from "@/scripts/map-filter";
import {
  setAffectedVisibility,
  setCenterVisibility,
  setReportVisibility,
} from "@/scripts/map";
import { createChipGroup } from "@/scripts/ui/chip-group";
import { $ } from "@/scripts/ui/dom";

/**
 * The checkboxes of `MapFilters.astro`.
 *
 * State lives here, not in an emitter store: nobody else consumes it. `map.ts`
 * keeps what it is given and filters internally, so the list and the points layer
 * stay unaware — the map filter hides pins, the list filter hides cards, two
 * different axes.
 */

const filter: MapFilter = {
  kinds: new Set(DEFAULT_MAP_FILTER.kinds),
  onlyActiveCenters: DEFAULT_MAP_FILTER.onlyActiveCenters,
  onlyRecentReports: DEFAULT_MAP_FILTER.onlyRecentReports,
};

const BUTTON_OFF = "border-slate-200 bg-white text-slate-700";
const BUTTON_ON = "border-red-300 bg-red-50 text-red-700";

let button: HTMLButtonElement | null = null;

function apply(): void {
  const types = new Set<CenterType>(
    CENTER_KINDS.filter((id) => filter.kinds.has(id)),
  );
  setCenterVisibility(types, filter.onlyActiveCenters);
  setReportVisibility(filter.kinds.has("reporte"), filter.onlyRecentReports);
  setAffectedVisibility(filter.kinds.has("afectada"));
  paintButton();
}

function paintButton(): void {
  if (!button) return;
  const filtering = !isDefaultFilter(filter);
  for (const cls of BUTTON_OFF.split(" "))
    button.classList.toggle(cls, !filtering);
  for (const cls of BUTTON_ON.split(" "))
    button.classList.toggle(cls, filtering);
}

function paintFlags(card: HTMLElement): void {
  for (const box of card.querySelectorAll<HTMLInputElement>(
    "[data-filter-flag]",
  )) {
    const flag = box.dataset.filterFlag as
      "onlyActiveCenters" | "onlyRecentReports";
    box.checked = filter[flag];
  }
}

export function initMapFilter(): void {
  const card = $<HTMLElement>("filters-card");
  button = document.getElementById("fab-filter") as HTMLButtonElement | null;

  const kinds = createChipGroup<MarkerKind>(card, {
    attribute: "filter-kind",
    chips: MARKER_KINDS,
    selected: filter.kinds,
    onChange: (selected) => {
      filter.kinds = selected;
      apply();
    },
  });

  card.addEventListener("change", (event) => {
    const box = event.target as HTMLInputElement;
    const flag = box.dataset.filterFlag as
      "onlyActiveCenters" | "onlyRecentReports" | undefined;
    if (!flag) return;
    filter[flag] = box.checked;
    apply();
  });

  document.getElementById("filters-reset")?.addEventListener("click", () => {
    filter.kinds = new Set(DEFAULT_MAP_FILTER.kinds);
    filter.onlyActiveCenters = DEFAULT_MAP_FILTER.onlyActiveCenters;
    filter.onlyRecentReports = DEFAULT_MAP_FILTER.onlyRecentReports;
    kinds.set(filter.kinds);
    paintFlags(card);
    apply();
  });

  kinds.paint();
  paintFlags(card);
  apply();
}
