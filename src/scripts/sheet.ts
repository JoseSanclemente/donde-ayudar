import gsap from "gsap";
import { ARCHIVE } from "@/consts";
import { clearSelection, refreshSize } from "@/scripts/map";
import { isMobile, onBreakpointChange } from "@/scripts/ui/breakpoint";

/**
 * Mobile bottom sheet: the panel (form + list) opens over the map at full
 * screen and closes completely.
 * Opens from the menu button (`#sheet-toggle`, above the FAB) and closes with
 * the header's X, the scrim or by dragging down.
 * At >=1024px the sheet is `display: contents` and this module touches nothing:
 * the desktop layout stays as it always was.
 *
 * A third state sits between the two: `peek`, where the sheet keeps a bit more
 * than half its height on screen. Nothing reaches it on its own — it is what
 * `peekSheet()` asks for when the form has just dropped a pin and the map above
 * has to be seen without losing the form.
 */

type State = "closed" | "open" | "peek";

const reduceMotion = window.matchMedia(
  "(prefers-reduced-motion: reduce)",
).matches;

const TAP_SLOP = 6;

let sheet: HTMLDivElement;
let grab: HTMLDivElement;
let body: HTMLDivElement | null = null;
let scrim: HTMLDivElement | null = null;
let fab: HTMLButtonElement | null = null;
let menu: HTMLButtonElement | null = null;
let funnel: HTMLButtonElement | null = null;
let pets: HTMLAnchorElement | null = null;
let tabs: HTMLButtonElement[] = [];

let closedY = 0;

let peekY = 0;

/** Whoever wants to know which panel is in view. A `Set` and not the `data/`
 * emitter: domain modules do not depend on that layer. */
const tabWatchers = new Set<() => void>();

function getState(): State {
  return (sheet.dataset.state as State) ?? "closed";
}

/** `true` if that panel is being viewed: always on desktop, on mobile only
 * with the sheet out of its closed position. */
export function isTabVisible(tab: string): boolean {
  if (!sheet || sheet.dataset.tab !== tab) return false;

  return !isMobile() || getState() !== "closed";
}

/** Tabs with something to look at. The header dot is the panel's own mark; the
 * badge over the menu button is the union of them all, because with the sheet
 * closed the header is off screen and the button is the only thing left. */
const flagged = new Set<string>();

/**
 * Turns a tab's notice on or off. The dots live here and not in each feature:
 * one of them does not know whether another panel also has something, and the
 * menu badge is exactly that sum.
 */
export function setTabDot(tab: string, on: boolean): void {
  if (on) flagged.add(tab);
  else flagged.delete(tab);

  const dot = document.getElementById(`${tab}-dot`);
  if (dot) dot.hidden = !on;
  const badge = document.getElementById("menu-dot");
  if (badge) badge.hidden = flagged.size === 0;
}

export function onTabChange(fn: () => void): void {
  tabWatchers.add(fn);
}

function notifyTabWatchers() {
  for (const fn of tabWatchers) fn();
}

/**
 * Content always starts at the top. Scroll lives in `#sheet-body`, the same for
 * all tabs: without this, opening the sheet or switching panel inherits the
 * previous scroll and the new one starts halfway. On desktop the element is
 * `display: contents` and has no scroll of its own, so nothing happens.
 */
function scrollToTop() {
  if (body) body.scrollTop = 0;
}

function measure() {
  closedY = sheet.offsetHeight + 24;
  peekY = Math.min(Math.round(sheet.offsetHeight * 0.45), closedY);
}

/**
 * How much of the viewport the sheet covers right now, in pixels. Zero on
 * desktop and when closed. Whoever moves the map while the sheet is up needs
 * it: the container centre is under the panel, so the target has to be pushed
 * into the strip that is left.
 */
export function getSheetCover(): number {
  if (!sheet || !isMobile()) return 0;
  const state = getState();
  if (state === "closed") return 0;
  return state === "peek"
    ? Math.max(0, sheet.offsetHeight - peekY)
    : sheet.offsetHeight;
}

/**
 * Floating buttons live while the sheet is closed: open, they would cover it
 * and the sheet brings its own X. The FAB also hides with the form already in
 * view (it would be a button leading nowhere). But only in view: closing the
 * sheet with the form open leaves it on `reportar` with nothing visible, and
 * there the FAB is just what is needed to go back.
 *
 * The center button is not here: it lives top right, with the zoom, and the
 * sheet does not reach there. Hiding it while the two buttons above stay put
 * would look like a fault.
 */
function paintControls() {
  const covered = isMobile() && getState() !== "closed";
  if (fab) fab.hidden = isTabVisible("reportar") || covered;
  if (menu) menu.hidden = !isMobile() || covered;

  if (funnel) {
    funnel.hidden = covered;
    funnel.setAttribute("aria-expanded", String(isTabVisible("filtros")));
  }

  if (pets) pets.hidden = covered;
}

function paintScrim(state: State, animate: boolean) {
  if (!scrim) return;
  if (!isMobile()) {
    gsap.set(scrim, { opacity: 0 });
    scrim.hidden = true;
    return;
  }
  gsap.killTweensOf(scrim);

  if (state === "open") {
    scrim.hidden = false;
    if (!animate || reduceMotion) gsap.set(scrim, { opacity: 1 });
    else gsap.to(scrim, { opacity: 1, duration: 0.35, ease: "power3.out" });
    return;
  }
  if (!animate || reduceMotion) {
    gsap.set(scrim, { opacity: 0 });
    scrim.hidden = true;
    return;
  }
  gsap.to(scrim, {
    opacity: 0,
    duration: 0.3,
    ease: "power3.out",

    onComplete: () => {
      if (getState() !== "open" && scrim) scrim.hidden = true;
    },
  });
}

function offsetFor(state: State): number {
  if (state === "open") return 0;
  return state === "peek" ? peekY : closedY;
}

function moveTo(state: State, animate = true) {
  sheet.dataset.state = state;
  paintControls();
  notifyTabWatchers();
  paintScrim(state, animate);

  if (state === "closed") measure();
  const y = offsetFor(state);
  if (!animate || reduceMotion) {
    gsap.set(sheet, { y });
    return;
  }
  gsap.to(sheet, {
    y,
    duration: 0.35,
    ease: "power3.out",

    onComplete: () => {
      if (getState() !== "closed") return;
      measure();
      gsap.set(sheet, { y: closedY });
    },
  });
}

export function openSheet(): void {
  if (!isMobile() || getState() === "open") return;

  if (getState() !== "peek") scrollToTop();
  measure();
  moveTo("open");
}

/**
 * Lowers the sheet without closing it: the map above becomes visible while the
 * form stays on screen. Only from `open` — nothing else has anything to lower.
 */
export function peekSheet(): void {
  if (!isMobile() || getState() !== "open") return;
  measure();
  moveTo("peek");
}

export function closeSheet(): void {
  if (!isMobile() || getState() === "closed") return;

  closeDetailPanel();
  moveTo("closed");
}

function paintTabs() {
  for (const button of tabs) {
    button.setAttribute(
      "aria-selected",
      String(button.dataset.tabBtn === sheet.dataset.tab),
    );
  }
  for (const panel of sheet.querySelectorAll<HTMLElement>("[data-tab-panel]")) {
    panel.toggleAttribute(
      "data-active",
      panel.dataset.tabPanel === sheet.dataset.tab,
    );
  }
  const tab = sheet.dataset.tab;
  sheet.dataset.tall = String(tab !== "reportar" && tab !== "filtros");
  paintControls();
  notifyTabWatchers();
}

/**
 * Switches panel. On mobile the panel is exclusive, so opening one opens the
 * sheet; `open: false` switches panel without touching the position, which is
 * needed when closing the form after submitting, with the sheet already closed.
 */
function showTab(tab: string, open = true) {
  if (sheet.dataset.tab === "detalle" && tab !== "detalle") clearSelection();
  sheet.dataset.tab = tab;
  paintTabs();
  scrollToTop();
  if (!isMobile()) return;
  measure();
  if (open) moveTo("open");
  else if (getState() !== "open") gsap.set(sheet, { y: offsetFor(getState()) });
}

export function openReportPanel(): void {
  showTab("reportar");
  if (isMobile()) return;

  document.getElementById("report-name")?.focus();
}

export function closeReportPanel(): void {
  if (sheet.dataset.tab !== "reportar") return;

  showTab("puntos", false);
}

/**
 * The city log. Unlike the form or the detail, this one does have its button in
 * the tablist — the banner in the header is a second door to it, for the newest
 * novedad, which on mobile is otherwise behind a closed sheet.
 */
export function openUpdatesPanel(): void {
  showTab("novedades");
}

/**
 * A marker's detail. A tab with no button in the tablist, like `reportar`: it
 * is reached by tapping a point on the map, not from the header.
 */
export function openDetailPanel(): void {
  showTab("detalle");
}

export function closeDetailPanel(): void {
  if (sheet.dataset.tab !== "detalle") return;

  showTab("puntos", false);
}

/**
 * The map filter. Another tab with no button in the tablist: reached by the
 * floating funnel and nothing else. On desktop `showTab` does not move the
 * sheet, it only changes `data-tab`, which the stylesheet reads to show the
 * popover.
 */
export function openFilterPanel(): void {
  showTab("filtros");
}

export function closeFilterPanel(): void {
  if (sheet.dataset.tab !== "filtros") return;

  showTab("puntos", false);
}

function applyBreakpoint() {
  if (!isMobile()) {
    gsap.set(sheet, { clearProps: "transform" });
    paintScrim("closed", false);
  } else {
    measure();
    moveTo(getState(), false);
  }
  paintControls();
  notifyTabWatchers();
  refreshSize();
}

function initDrag() {
  let startY = 0;
  let startTranslate = 0;
  let lastY = 0;
  let lastTime = 0;
  let velocity = 0;
  let dragging = false;
  let moved = 0;

  grab.addEventListener("pointerdown", (event: PointerEvent) => {
    if (!isMobile()) return;

    if ((event.target as HTMLElement).closest('button, [role="tablist"]'))
      return;

    dragging = true;
    moved = 0;
    velocity = 0;
    startY = lastY = event.clientY;
    lastTime = event.timeStamp;
    startTranslate =
      (gsap.getProperty(sheet, "y") as number) ?? offsetFor(getState());
    grab.setPointerCapture(event.pointerId);
    gsap.killTweensOf(sheet);
  });

  grab.addEventListener("pointermove", (event: PointerEvent) => {
    if (!dragging) return;
    const delta = event.clientY - startY;
    moved = Math.max(moved, Math.abs(delta));

    const dt = event.timeStamp - lastTime;
    if (dt > 0) velocity = (event.clientY - lastY) / dt;
    lastY = event.clientY;
    lastTime = event.timeStamp;

    const y = Math.min(closedY, Math.max(0, startTranslate + delta));
    gsap.set(sheet, { y });

    if (scrim && !scrim.hidden) gsap.set(scrim, { opacity: 1 - y / closedY });
  });

  const end = (event: PointerEvent) => {
    if (!dragging) return;
    dragging = false;
    if (grab.hasPointerCapture(event.pointerId))
      grab.releasePointerCapture(event.pointerId);

    if (moved < TAP_SLOP) {
      moveTo(getState() === "open" ? "closed" : "open");
      return;
    }

    if (Math.abs(velocity) > 0.5) {
      if (velocity < 0) moveTo("open");
      else moveTo(getState() === "open" ? "peek" : "closed");
      return;
    }
    const y = (gsap.getProperty(sheet, "y") as number) ?? closedY;
    const states: State[] = ["open", "peek", "closed"];
    let nearest: State = "closed";
    let best = Infinity;
    for (const state of states) {
      const distance = Math.abs(y - offsetFor(state));
      if (distance < best) {
        best = distance;
        nearest = state;
      }
    }
    moveTo(nearest);
  };

  grab.addEventListener("pointerup", end);
  grab.addEventListener("pointercancel", end);
}

export function initSheet(): void {
  sheet = document.getElementById("sheet") as HTMLDivElement;
  grab = document.getElementById("sheet-grab") as HTMLDivElement;
  if (!sheet || !grab) return;

  body = document.getElementById("sheet-body") as HTMLDivElement | null;
  scrim = document.getElementById("sheet-scrim") as HTMLDivElement | null;
  fab = ARCHIVE
    ? null
    : (document.getElementById("fab-report") as HTMLButtonElement | null);
  menu = document.getElementById("sheet-toggle") as HTMLButtonElement | null;
  funnel = document.getElementById("fab-filter") as HTMLButtonElement | null;
  pets = document.getElementById("fab-pets") as HTMLAnchorElement | null;
  tabs = [...grab.querySelectorAll<HTMLButtonElement>("[data-tab-btn]")];

  for (const button of tabs) {
    button.addEventListener("click", () =>
      showTab(button.dataset.tabBtn as string),
    );
  }

  const raiseFromPeek = () => {
    if (getState() === "peek") openSheet();
  };
  body?.addEventListener("pointerdown", raiseFromPeek);
  body?.addEventListener("focusin", raiseFromPeek);

  menu?.addEventListener("click", () => {
    const tab = sheet.dataset.tab;
    if (tab === "reportar" || tab === "detalle" || tab === "filtros")
      showTab("puntos");
    else openSheet();
  });
  scrim?.addEventListener("click", closeSheet);
  document.getElementById("sheet-close")?.addEventListener("click", closeSheet);

  fab?.addEventListener("click", openReportPanel);

  funnel?.addEventListener("click", () => {
    if (isTabVisible("filtros")) closeFilterPanel();
    else openFilterPanel();
  });

  document.addEventListener("pointerdown", (event) => {
    if (isMobile() || !isTabVisible("filtros")) return;
    const target = event.target as HTMLElement;
    if (target.closest("#filters-card") || target.closest("#fab-filter"))
      return;
    closeFilterPanel();
  });

  document
    .getElementById("close-report")
    ?.addEventListener("click", closeReportPanel);
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;

    if (sheet.dataset.tab === "reportar") closeReportPanel();
    else if (isTabVisible("filtros")) closeFilterPanel();
    else closeSheet();
  });

  paintTabs();

  initDrag();

  new ResizeObserver(() => {
    if (!isMobile()) return;

    if (gsap.isTweening(sheet)) return;
    measure();
    if (getState() !== "open") gsap.set(sheet, { y: offsetFor(getState()) });
  }).observe(sheet);

  let resizeTimer = 0;
  window.addEventListener("resize", () => {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(applyBreakpoint, 150);
  });
  onBreakpointChange(applyBreakpoint);

  applyBreakpoint();
}
