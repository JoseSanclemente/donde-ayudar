import {
  locateUser,
  writeCachedCoords,
  type Coords,
} from "@/scripts/geolocation";
import {
  flyToUser,
  mountControl,
  setInitialView,
  setUserMarker,
} from "@/scripts/map";
import { $ } from "@/scripts/ui/dom";
import { showToast } from "@/scripts/ui/toast";

/**
 * Where the map viewer is: the initial view, the blue dot and the button to go
 * back to it.
 *
 * Permission is asked on load and the answer may be slow or never come: the map
 * is already painted meanwhile and stays if tapped. At boot nothing is announced —
 * nobody asked, and the map opening here or there is not an error the person must
 * handle. On tapping the button it is: that is an explicit question and must be
 * answered.
 *
 * The dot is drawn only with a live browser answer, never with the saved
 * coordinate: centering the map on a weeks-old position hurts nobody, but a dot
 * saying «estás acá» would be lying.
 */
let coords: Coords | null = null;
let inFlight = false;

/**
 * The live position, or `null` if permission has not answered. Deliberately does
 * not fall back to the cache: whoever wants the old one asks `readCachedCoords()`
 * and knows what they are reading.
 */
export function getUserCoords(): Coords | null {
  return coords;
}

function remember(next: Coords): void {
  coords = next;
  writeCachedCoords(next);
  setUserMarker(next.lat, next.lng);
}

function locateAndFly(): void {
  if (inFlight) return;
  inFlight = true;
  void locateUser().then((next) => {
    inFlight = false;
    if (!next) {
      showToast(
        "No pudimos obtener tu ubicación. Revisa los permisos del navegador.",
      );
      return;
    }
    remember(next);
    flyToUser();
  });
}

/**
 * `onLocate` runs on tapping the button, before knowing if there is a position.
 * The figures card uses it to dismiss itself: approaching your own point is the
 * opposite of viewing the whole country, and waiting for permission to answer
 * would leave the card up all that while.
 *
 * Passed as a parameter, not imported, because a feature does not import another:
 * `app.ts` wires them.
 */
export function initUserLocation(onLocate?: () => void): void {
  void locateUser().then((next) => {
    if (!next) return;
    remember(next);
    setInitialView(next.lat, next.lng);
  });

  const button = $("locate-me");

  mountControl(button);

  button.addEventListener("click", () => {
    onLocate?.();

    if (coords) flyToUser();
    else locateAndFly();
  });
}
