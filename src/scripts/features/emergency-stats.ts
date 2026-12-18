import gsap from "gsap";
import {
  getDepartmentCut,
  getNationalCut,
  onStats,
} from "@/scripts/data/stats";
import { formatFigure, readFigures, type Snapshot } from "@/scripts/stats";
import { isMobile } from "@/scripts/ui/breakpoint";
import { $, scheduleRender } from "@/scripts/ui/dom";
import { escapeHtml } from "@/scripts/ui/html";
import { absoluteTime } from "@/scripts/ui/time";

/**
 * The emergency figures: the card that drops from the header when zooming out.
 *
 * Returns its verbs instead of listening to buttons, because the buttons belong to
 * other features and a feature does not import another: `app.ts` wires them, as
 * `pets.ts` passes the grid's `setFilter` to the filter. «Ver toda la emergencia»
 * opens it; the ✕ and «centrar en mí» close it.
 *
 * Numbers count up from zero. Not decoration: they answer a gesture — zooming out
 * until everything fits — and counting makes gesture and figure read as one.
 * Reduced-motion users see them set at once.
 */
const reduceMotion = window.matchMedia(
  "(prefers-reduced-motion: reduce)",
).matches;

const COUNT_SECONDS = 1.1;

const SLIDE_IN_SECONDS = 0.45;

/**
 * The slide back up, shorter than the drop. Entering is an answer and gets
 * watched; leaving is a chore and gets in the way — here for real, because
 * «centrar en mí» also closes it and a map flight follows.
 */
const SLIDE_OUT_SECONDS = 0.28;

/**
 * The gap between header and card, in pixels — the `0.5rem` of the
 * `#emergency-stats` rule in `global.css`. Added to the height to compute how far
 * it rises: with height alone the top edge lands exactly on the header's and the
 * last frame leaves it peeking out.
 */
const SLIDE_GAP = 8;

/**
 * Below the header (900) while moving, so the travel is covered.
 *
 * At rest the card sits at 1060, above the floating buttons at 1050: still, it must
 * beat them. But entering and leaving it must lose to the header, or it would come
 * from above it instead of from behind. Two answers for two moments, so the
 * z-index animates with the rest.
 */
const SLIDE_Z = 880;

/**
 * The gap between the card's bottom edge and the northernmost pin, so they do not
 * touch.
 */
const RESERVE_AIR = 12;

function travel(card: HTMLElement): number {
  return -(card.offsetHeight + SLIDE_GAP);
}

/**
 * Slides in from behind the header, on mobile only.
 *
 * There the header floats over the map, so as the card rises behind it, it is
 * really covered: the animation does not fake leaving the header, it leaves. On
 * desktop there is nowhere to come from — the card is first in the column, in
 * flow, under a non-floating header — and a drop there would be causeless
 * decoration.
 */
function slideIn(card: HTMLElement): void {
  gsap.killTweensOf(card);
  if (reduceMotion || !isMobile()) {
    gsap.set(card, { clearProps: "transform,opacity,zIndex" });
    return;
  }
  gsap.fromTo(
    card,
    { y: travel(card), opacity: 0, zIndex: SLIDE_Z },
    {
      y: 0,
      opacity: 1,
      duration: SLIDE_IN_SECONDS,
      ease: "power3.out",

      clearProps: "transform,opacity,zIndex",
    },
  );
}

/**
 * Leaves the way it came: back behind the header.
 *
 * `hidden` is set at the end, not the start — a hidden element does not animate —
 * so the card stays until it finishes. `killTweensOf` on entry keeps two closes in
 * a row, or a close over an open, from fighting over the same `transform`.
 */
function slideOut(card: HTMLElement, done: () => void): void {
  gsap.killTweensOf(card);
  if (reduceMotion || !isMobile() || card.hidden) {
    gsap.set(card, { clearProps: "transform,opacity,zIndex" });
    done();
    return;
  }
  gsap.to(card, {
    y: travel(card),
    opacity: 0,
    zIndex: SLIDE_Z,
    duration: SLIDE_OUT_SECONDS,
    ease: "power3.in",
    onComplete: () => {
      done();
      gsap.set(card, { clearProps: "transform,opacity,zIndex" });
    },
  });
}

/**
 * One figure: label below the number on big ones, beside it on the rest.
 *
 * The text is rendered with its final value, not zero. This fixes figures
 * dropping to zero by themselves: the store re-emits on a realtime event or when
 * `sync` re-reads on tab return, and each emission rebuilds this HTML. Born at
 * zero, that repaint left the open card full of zeros with nothing to animate
 * them back. Zero is `countUp`'s business: it writes it on the first frame of the
 * count and fills it right away.
 */
function figureHtml(label: string, value: number, headline: boolean): string {
  const text = formatFigure(value);
  if (headline)
    return `
      <div>
        <dd data-count="${value}" class="text-2xl font-semibold leading-none tabular-nums text-slate-900">${text}</dd>
        <dt class="mt-1 text-xs leading-tight text-slate-500">${escapeHtml(label)}</dt>
      </div>`;
  return `
    <div class="flex items-baseline justify-between gap-3">
      <dt class="text-xs text-slate-600">${escapeHtml(label)}</dt>
      <dd data-count="${value}" class="text-xs font-semibold tabular-nums text-slate-900">${text}</dd>
    </div>`;
}

function cutLine(snapshot: Snapshot): string {
  return `Corte: ${absoluteTime(snapshot.cutAt)}`;
}

function render(): void {
  const card = $("emergency-stats");
  const national = getNationalCut();

  if (!national) {
    card.dataset.ready = "";
    return;
  }
  card.dataset.ready = "true";

  $("emergency-stats-headline").innerHTML = readFigures(national, "headline")
    .map(({ label, value }) => figureHtml(label, value, true))
    .join("");
  $("emergency-stats-rest").innerHTML = readFigures(national, "rest")
    .map(({ label, value }) => figureHtml(label, value, false))
    .join("");
  $("emergency-stats-cut").textContent = cutLine(national);

  const departmental = getDepartmentCut();
  const block = $("emergency-stats-departmental");
  block.hidden = !departmental;
  if (departmental) {
    $("emergency-stats-departments").innerHTML = readFigures(
      departmental,
      "departmental",
    )
      .map(({ label, value }) => figureHtml(label, value, false))
      .join("");
    $("emergency-stats-departmental-cut").textContent = cutLine(departmental);
  }

  const source = $("emergency-stats-source");
  source.innerHTML = national.sourceUrl
    ? `Fuente: <a class="underline" href="${escapeHtml(national.sourceUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(national.source)}</a>`
    : `Fuente: ${escapeHtml(national.source)}`;
}

/**
 * Measures how much the card will cover, **without showing it**.
 *
 * The flight needs the number before starting — it is the padding that lowers the
 * pins — and the card does not appear until the flight lands. `hidden` cannot be
 * measured: `display: none` has no rectangle.
 *
 * So it is uncovered with `visibility: hidden`, which does take space, measured,
 * and covered again. All three in the same tick without yielding, so no
 * intermediate frame is ever painted. Costs one forced layout, once per tap.
 *
 * Actually showing it was tried and was worse: measuring needed it out before the
 * flight, where it sat a full second with zeroed numbers while the map finished
 * moving.
 */
function measure(card: HTMLElement): number {
  if (!isMobile()) return 0;
  card.style.visibility = "hidden";
  card.hidden = false;

  const bottom = card.getBoundingClientRect().bottom;
  card.hidden = true;
  card.style.visibility = "";
  return bottom + RESERVE_AIR;
}

/**
 * Counts from zero to the value already written.
 *
 * Visible only: a `<dd>` inside the folded detail has its number set and nobody
 * would see it animate — worse, it would show mid-count when unfolded.
 */
function countUp(card: HTMLElement): void {
  for (const el of card.querySelectorAll<HTMLElement>("[data-count]")) {
    const target = Number(el.dataset.count);
    if (!Number.isFinite(target)) continue;
    gsap.killTweensOf(el);
    if (reduceMotion || el.offsetParent === null) {
      el.textContent = formatFigure(target);
      continue;
    }
    const counter = { n: 0 };
    gsap.to(counter, {
      n: target,
      duration: COUNT_SECONDS,
      ease: "power2.out",
      onUpdate: () => {
        el.textContent = formatFigure(counter.n);
      },

      onComplete: () => {
        el.textContent = formatFigure(target);
      },
    });
  }
}

export type EmergencyStats = {
  /**
   * How much the card will cover from the top of the map, measured without showing
   * it. Before the flight, which uses it as padding. On desktop, nothing.
   */
  reservedTop: () => number;

  show: () => void;
  hide: () => void;
};

export function initEmergencyStats(): EmergencyStats {
  const card = $("emergency-stats");
  const details = $("emergency-stats-details");
  const toggle = $<HTMLButtonElement>("emergency-stats-toggle");
  const caret = $("emergency-stats-caret");

  const paint = scheduleRender(render);
  render();
  onStats(paint);

  const hide = () => {
    slideOut(card, () => {
      card.hidden = true;
    });
  };

  const fold = (open: boolean) => {
    details.hidden = !open;
    toggle.setAttribute("aria-expanded", String(open));
    caret.style.transform = open ? "rotate(180deg)" : "";
  };

  toggle.addEventListener("click", () => fold(Boolean(details.hidden)));

  $("emergency-stats-close").addEventListener("click", hide);

  return {
    reservedTop: () => {
      if (card.dataset.ready !== "true") return 0;
      fold(false);
      return measure(card);
    },
    show: () => {
      if (card.dataset.ready !== "true") return;
      fold(false);
      card.hidden = false;

      slideIn(card);
      countUp(card);
    },
    hide,
  };
}
