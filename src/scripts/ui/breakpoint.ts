/**
 * The one place where the mobile/desktop cut lives. Used by the sheet and the
 * map, and `map.ts` cannot ask `sheet.ts` because the sheet already imports
 * from the map, hence the media query lives here, in `ui/`.
 */

const mobile = window.matchMedia("(max-width: 1023px)");

export function isMobile(): boolean {
  return mobile.matches;
}

export function onBreakpointChange(handler: () => void): void {
  mobile.addEventListener("change", handler);
}
