import { initPetsData } from "@/scripts/data/boot-pets";
import { onError } from "@/scripts/data/errors";
import { getPetsState, onPetsState } from "@/scripts/data/pets";
import { initPetsFilter, PLACE_PARAM } from "@/scripts/features/pets-filter";
import {
  initPetsGrid,
  PET_PARAM,
  type PetsGrid,
} from "@/scripts/features/pets-grid";
import { initPetSheet } from "@/scripts/pet-sheet";
import { startTimeTicker } from "@/scripts/ui/time";
import { showToast } from "@/scripts/ui/toast";

/**
 * The `/mascotas` boot, the twin of `app.ts` for the other page. Nothing here
 * touches the map, so Leaflet, the street grid and the other five stores stay
 * out of this bundle.
 */

initPetSheet();
dropPlaceForPetLink();

const grid = initPetsGrid();
initPetsFilter(grid.setFilter);
openPetFromUrl(grid);

startTimeTicker();

onError(showToast);

void initPetsData();

/**
 * Whoever arrives from a batch's WhatsApp carries the pet code in the URL
 * (`/mascotas?mascota=ROYI-00012`). Like the `lugar` filter: read at boot and
 * handled only once the store says `ready` (before that there is nobody to
 * find), and removed from the bar with `replaceState`, because arriving from a
 * message is not a page someone navigated. The grid and the filter do not know
 * each other; tying them is the boot's job.
 */
function openPetFromUrl(pets: PetsGrid): void {
  const code = new URLSearchParams(location.search).get(PET_PARAM)?.trim();
  if (!code) return;

  const open = () => {
    const url = new URL(location.href);
    url.searchParams.delete(PET_PARAM);
    history.replaceState(history.state, "", url);
    pets.focusPet(code);
  };

  if (getPetsState().state === "ready") {
    open();
    return;
  }
  const stop = onPetsState((state) => {
    if (state !== "ready") return;
    stop();
    open();
  });
}

function dropPlaceForPetLink(): void {
  const url = new URL(location.href);
  if (!url.searchParams.has(PET_PARAM)) return;
  url.searchParams.delete(PLACE_PARAM);
  history.replaceState(history.state, "", url);
}
