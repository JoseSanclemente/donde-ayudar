import { ARCHIVE } from "@/consts";
import { MISSING_ENV_MESSAGE, supabase } from "@/scripts/supabase";
import { onReconnect, startLive } from "@/scripts/data/live";
import { loadPets, setPetsState } from "@/scripts/data/pets";

/**
 * Boot for `/mascotas`: initial load, realtime and re-read.
 *
 * Separate from `data/boot.ts` because that one imports all six stores to call their
 * `load…()`, and a static import drags the module into the bundle: reusing it here
 * would charge this page for six tables, their realtime subscriptions and Leaflet.
 * The same goes for `sync.ts`, which imports the same six.
 *
 * No anonymous session either: the page only reads, and the SELECT policy is
 * `to anon`. Signing in would put a full round trip before the first photo.
 */

const THROTTLE_MS = 30_000;

let lastSyncAt = 0;
let inFlight = false;

async function resync(force: boolean): Promise<void> {
  if (!supabase || inFlight) return;
  if (!force && lastSyncAt && Date.now() - lastSyncAt < THROTTLE_MS) return;
  inFlight = true;
  try {
    await loadPets();
    lastSyncAt = Date.now();
    setPetsState("ready");
  } catch {
    setPetsState(
      "error",
      "No se pudieron cargar las mascotas. Revisa la conexión.",
    );
  } finally {
    inFlight = false;
  }
}

export async function initPetsData(): Promise<void> {
  if (!supabase) {
    setPetsState("error", MISSING_ENV_MESSAGE);
    return;
  }
  setPetsState("loading");
  await resync(true);

  if (!ARCHIVE) {
    onReconnect(() => void resync(true));
    startLive();
  }

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") void resync(false);
  });
}
