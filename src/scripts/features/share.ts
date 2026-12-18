import { SITE_URL } from "@/consts";
import { getShareCard } from "@/scripts/map";
import { showToast } from "@/scripts/ui/toast";

/**
 * The card renderer loads on the first tap of «Compartir», not at boot: it is a
 * 20 kB canvas renderer the first screen does not use. The `import()` resolves
 * once — the module stays in the module cache — and does not change the shape of
 * the operation: between the click and the native sheet the cropped tiles were
 * already being awaited.
 */
const loadRenderer = () => import("@/scripts/share-card");

/**
 * The share button of a marker's detail: draws the point's image and hands it to
 * the system. On mobile that is the native sheet — WhatsApp, Instagram, Telegram
 * — with the PNG attached; on desktop almost no browser shares files, so it
 * downloads and copies the site link.
 *
 * Delegated listener on `document`, for the same reason as `marker-actions.ts`:
 * the popup and bottom sheet are rebuilt whole on each store emission, and a
 * listener on the node would have to be reattached every tick.
 */
export function initShare(): void {
  const warmed = new Set<string>();
  const warm = (event: Event) => {
    const found = cardOf(event);
    if (!found || warmed.has(found.key)) return;
    warmed.add(found.key);
    void loadRenderer().then(({ prefetchShareTiles }) =>
      prefetchShareTiles(found.card),
    );
  };
  document.addEventListener("pointerenter", warm, true);
  document.addEventListener("pointerdown", warm);

  document.addEventListener("click", (event) => {
    const button = (
      event.target as HTMLElement | null
    )?.closest<HTMLButtonElement>("[data-share]");
    if (!button) return;

    const key = button.dataset.share;
    if (!key) return;
    const card = getShareCard(key);
    if (!card) return;

    void share(button, card.name, async () => {
      const { renderShareCard } = await loadRenderer();
      return renderShareCard(card);
    });
  });
}

function cardOf(event: Event) {
  const button = (
    event.target as HTMLElement | null
  )?.closest?.<HTMLButtonElement>("[data-share]");
  const key = button?.dataset.share;
  if (!key) return null;
  const card = getShareCard(key);
  return card ? { key, card } : null;
}

async function share(
  button: HTMLButtonElement,
  name: string,
  render: () => Promise<Blob>,
): Promise<void> {
  if (button.disabled) return;

  button.disabled = true;
  button.setAttribute("aria-busy", "true");
  button.classList.add("animate-pulse");

  try {
    const blob = await render();
    const file = new File([blob], "donde-ayudar.png", { type: "image/png" });
    const text = `«${name}» — ${SITE_URL}`;

    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: name, text });
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError")
          return;

        console.error("share sheet failed", error);
      }
    }

    download(file);

    let copied = false;
    try {
      await navigator.clipboard.writeText(SITE_URL);
      copied = true;
    } catch {}
    showToast(
      copied ? "Imagen descargada y enlace copiado." : "Imagen descargada.",
    );
  } catch (error) {
    console.error("share card failed", error);
    showToast("No se pudo generar la imagen.");
  } finally {
    button.disabled = false;
    button.removeAttribute("aria-busy");
    button.classList.remove("animate-pulse");
  }
}

function download(file: File): void {
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = file.name;
  link.click();

  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
