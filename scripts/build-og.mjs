/**
 * Generates the social image (`public/og.png`) and the manifest PNG icons.
 *
 *   pnpm og
 *
 * Deliberately not run on every build. Text rasterization depends on the
 * machine's installed fonts, and the Netlify build container differs from a
 * desktop: the title could shift, change font or go blank, unnoticed until the
 * link is shared. Run by hand, check the PNG, and commit the result to
 * `public/`, like `scripts/build-geo-index.mjs`.
 *
 * To run this in CI, commit a .woff/.ttf and pass it via `font.fontFiles`
 * instead of relying on system fonts.
 */
import { writeFile } from "node:fs/promises";
import { Resvg } from "@resvg/resvg-js";

const OUT_DIR = new URL("../public/", import.meta.url);

const RED = "#ef4444";
const RED_DARK = "#b91c1c";
const SLATE_900 = "#0f172a";
const SLATE_600 = "#475569";
const SLATE_400 = "#94a3b8";

const SITE_NAME = "Dónde Ayudar";

const FONTS = "Segoe UI, Inter, Helvetica Neue, Arial, sans-serif";

/**
 * The map report marker (`.pulse-marker` in global.css, frozen in
 * `public/favicon.svg`): faint ring, red ring, solid dot.
 */
function marker(cx, cy, scale) {
  return `
    <circle cx="${cx}" cy="${cy}" r="${54 * scale}" fill="${RED}" fill-opacity="0.16" />
    <circle cx="${cx}" cy="${cy}" r="${40 * scale}" fill="none" stroke="${RED}" stroke-width="${9 * scale}" />
    <circle cx="${cx}" cy="${cy}" r="${21 * scale}" fill="${RED}" />`;
}

const og = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="#ffffff" />
  <rect width="1200" height="12" fill="${RED}" />
  ${marker(210, 315, 1.75)}
  <g font-family="${FONTS}">
    <text x="410" y="196" fill="${RED_DARK}" font-size="28" font-weight="700" letter-spacing="3">EMERGENCIA SISMO — CALI</text>
    <text x="410" y="290" fill="${SLATE_900}" font-size="78" font-weight="700">${SITE_NAME}</text>
    <text x="410" y="366" fill="${SLATE_600}" font-size="34">Mapa colaborativo de edificios afectados,</text>
    <text x="410" y="414" fill="${SLATE_600}" font-size="34">los recursos que necesitan y dónde donar.</text>
    <text x="410" y="506" fill="${SLATE_400}" font-size="28" font-weight="600">${DOMAIN}</text>
  </g>
</svg>`;

function icon(size, pad = 0.86) {
  const half = size / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <rect width="${size}" height="${size}" fill="#ffffff" />
  ${marker(half, half, (half / 64) * pad)}
</svg>`;
}

async function render(name, svg, width) {
  const png = new Resvg(svg, {
    fitTo: { mode: "width", value: width },
    font: { loadSystemFonts: true, defaultFontFamily: "Segoe UI" },
  })
    .render()
    .asPng();
  await writeFile(new URL(name, OUT_DIR), png);
  console.log(`${name.padEnd(24)} ${(png.length / 1024).toFixed(1)} KB`);
}

await render("og.png", og, 1200);

await render("apple-touch-icon.png", icon(180), 180);
await render("icon-192.png", icon(192), 192);
await render("icon-512.png", icon(512), 512);

await render("icon-512-maskable.png", icon(512, 0.62), 512);
