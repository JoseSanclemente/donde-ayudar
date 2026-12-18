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
 * El arranque de `/mascotas`, el gemelo de `app.ts` para la otra página. Nada
 * de acá toca el mapa, así que Leaflet, la malla vial y los otros cinco stores
 * no entran a este bundle.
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
 * Quien llega desde el WhatsApp de una tanda trae en la dirección el código de
 * la mascota por la que escribe (`/mascotas?mascota=ROYI-00012`). Como el filtro
 * con `lugar`: se lee al arrancar y solo se atiende cuando el store dice
 * `ready` —antes no hay a quién buscar—, y se borra de la barra con
 * `replaceState`, porque llegar desde un mensaje no es una página que alguien
 * navegó. La cuadrícula y el filtro no se conocen entre sí; atarlos es el
 * trabajo del arranque.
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
