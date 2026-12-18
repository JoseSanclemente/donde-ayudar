import { loadAffectedZones } from "@/scripts/affected-zones";
import { setAffectedZones } from "@/scripts/map";

/**
 * Affected zones on the map.
 *
 * The shortest feature: no store, no realtime, no clock repaint like
 * `centers-layer.ts` — a zone does not expire after 24 hours. It is a static file
 * fetched once and drawn once.
 *
 * If the file is missing nothing breaks: the map lacks the layer and the rest of
 * the site works, the opposite of hanging boot on a curated JSON.
 */
export function initAffectedLayer(): void {
  void loadAffectedZones()
    .then(setAffectedZones)
    .catch((error) => console.warn("Zonas afectadas no disponibles:", error));
}
