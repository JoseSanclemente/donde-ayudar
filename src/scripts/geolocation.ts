/**
 * Where the person opening the map is. Not geocoding: the position is not
 * translated to an address or city, only the coordinates are returned so the
 * map starts where the person can act.
 *
 * None of this fails outward: without permission, API or a timely answer, the
 * map stays on Cali and the person sees no error.
 */

export type Coords = { lat: number; lng: number };

const CACHE_KEY = "da:last-coords";

const CACHE_TTL = 30 * 24 * 60 * 60 * 1000;

const OPTIONS: PositionOptions = {
  enableHighAccuracy: false,
  timeout: 8_000,
  maximumAge: 10 * 60 * 1000,
};

export function locateUser(): Promise<Coords | null> {
  if (typeof navigator === "undefined" || !navigator.geolocation) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve({ lat: coords.latitude, lng: coords.longitude }),
      () => resolve(null),
      OPTIONS,
    );
  });
}

type CachedCoords = Coords & { at: number };

/**
 * The position from the previous visit. Applied in the initial `setView`,
 * before the permission answers: the second visit opens already in their city,
 * without the jump from Cali.
 */
export function readCachedCoords(): Coords | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const cached = JSON.parse(raw) as Partial<CachedCoords>;
    if (
      typeof cached.lat !== "number" ||
      typeof cached.lng !== "number" ||
      typeof cached.at !== "number" ||
      Date.now() - cached.at > CACHE_TTL
    ) {
      return null;
    }
    return { lat: cached.lat, lng: cached.lng };
  } catch {
    return null;
  }
}

export function writeCachedCoords({ lat, lng }: Coords): void {
  try {
    const entry: CachedCoords = { lat, lng, at: Date.now() };
    localStorage.setItem(CACHE_KEY, JSON.stringify(entry));
  } catch {}
}
