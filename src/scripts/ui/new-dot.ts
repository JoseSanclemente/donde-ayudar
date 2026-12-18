export const NEW_DOT = "new-dot h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400";

/**
 * Builds an HTMLSpanElement for imperative DOM rendering.
 */
export function buildNewDot(extra = "", label = ""): HTMLSpanElement {
  const dot = document.createElement("span");
  dot.className = `${NEW_DOT} ${extra}`.trim();
  if (label) {
    const text = document.createElement("span");
    text.className = "sr-only";
    text.textContent = label;
    dot.append(text);
  } else {
    dot.setAttribute("aria-hidden", "true");
  }
  return dot;
}
