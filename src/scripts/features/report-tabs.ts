import { $ } from "@/scripts/ui/dom";

/**
 * The two tabs of `ReportTabs.astro`: report a need or register a collection
 * point.
 *
 * Separate from `sheet.ts` on purpose. That governs which sheet panel shows; this
 * is single-panel state, and putting it there would make the sheet know about
 * forms. The only thing that matters outside is the notice: the draggable pin and
 * the «click on the map» mode are unique, so the form that leaves must drop
 * them.
 */

export type ReportTab = "necesidad" | "acopio";

const watchers = new Set<(tab: ReportTab) => void>();

let container: HTMLDivElement | null = null;

export function currentReportTab(): ReportTab {
  return (container?.dataset.reportTab as ReportTab) ?? "necesidad";
}

export function onReportTabChange(fn: (tab: ReportTab) => void): void {
  watchers.add(fn);
}

export function showReportTab(tab: ReportTab): void {
  if (!container || currentReportTab() === tab) return;
  container.dataset.reportTab = tab;
  for (const button of container.querySelectorAll<HTMLButtonElement>(
    "[data-report-tab-btn]",
  )) {
    button.setAttribute(
      "aria-selected",
      String(button.dataset.reportTabBtn === tab),
    );
  }
  for (const fn of watchers) fn(tab);
}

export function initReportTabs(): void {
  container = $<HTMLDivElement>("report-tabs");
  container.addEventListener("click", (event) => {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>(
      "[data-report-tab-btn]",
    );
    if (!button) return;
    showReportTab(button.dataset.reportTabBtn as ReportTab);
  });
}
