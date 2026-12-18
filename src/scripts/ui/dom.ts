/**
 * DOM utilities shared by the features. They know neither the store nor the
 * map: they only talk to elements already in the HTML.
 */

/**
 * The layout sets the ids, so a missing one is a programming error, not a case
 * to handle. The silent cast used to let `undefined` through and the failure
 * showed up ten lines later, in another function.
 */
export function $<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Falta el elemento #${id} en el HTML.`);
  return el as T;
}

export function maybe$<T extends HTMLElement>(id: string): T | null {
  return document.getElementById(id) as T | null;
}

export function showError(el: HTMLElement, message: string): void {
  el.textContent = message;
  el.classList.remove("hidden");
}

export function clearError(el: HTMLElement): void {
  el.textContent = "";
  el.classList.add("hidden");
}

/**
 * Spaces out the calls of a burst: only the last one runs, `ms` after the
 * burst stopped. It lived in `geocode.ts` (its only use is spacing searches
 * while someone types), but from there it forced `location-picker` to import
 * the whole geocoder at boot just for this function, and the geocoder is not
 * needed until a form is open.
 */
export function debounce<A extends unknown[]>(
  fn: (...args: A) => void,
  ms: number,
): (...args: A) => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return (...args: A) => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => fn(...args), ms);
  };
}

/**
 * Wraps a render so a burst of changes paints once. Each store emits on its
 * own and realtime fires them almost together: without this, an insert that
 * touches two tables rebuilds the list twice in the same frame.
 */
export function scheduleRender(render: () => void): () => void {
  let queued = false;
  return () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      render();
    });
  };
}
