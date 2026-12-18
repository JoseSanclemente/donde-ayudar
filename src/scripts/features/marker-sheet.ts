import { onMarkerSelect } from "@/scripts/map";
import { closeDetailPanel, openDetailPanel } from "@/scripts/sheet";
import { $ } from "@/scripts/ui/dom";

/**
 * A point's detail on mobile. Leaflet's bubble ends up under the header and the
 * floating buttons on a phone screen, so tapping a marker raises the bottom sheet
 * with the same content as the popup — the map sends it already built, here it
 * only finds a container.
 */
export function initMarkerSheet(): void {
  const body = $<HTMLDivElement>("detail-body");

  onMarkerSelect((selection) => {
    if (!selection) {
      closeDetailPanel();
      body.replaceChildren();
      return;
    }

    body.innerHTML = selection.html;
    openDetailPanel();
  });
}
