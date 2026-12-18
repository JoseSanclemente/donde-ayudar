import { $ } from "@/scripts/ui/dom";

/**
 * Publishes the header's real height as `--header-h`.
 *
 * On mobile the header floats over the full-screen map: nobody reserves that
 * space, so Leaflet's controls are pushed down by hand from CSS. A fixed value
 * fell short once the header grew — notch safe area, the saturated-points notice,
 * or a two-line title — and the zoom buttons ended up under the white strip.
 */
export function initHeaderOffset(): void {
  const header = $<HTMLElement>("site-header");

  const publish = () => {
    document.documentElement.style.setProperty(
      "--header-h",
      `${header.getBoundingClientRect().bottom}px`,
    );
  };

  new ResizeObserver(publish).observe(header);
  publish();
}
