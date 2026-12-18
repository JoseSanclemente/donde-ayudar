import { ARCHIVE } from "@/consts";
import {
  fetchPetContact,
  getPetContact,
  getPets,
  getPetsState,
  onPets,
  onPetsState,
  type Pet,
  type PetContact,
  type PetContactType,
} from "@/scripts/data/pets";
import {
  DEFAULT_PETS_FILTER,
  matchesPetsFilter,
  PET_KINDS,
  PET_SEXES,
  type PetsFilter,
} from "@/scripts/pets-filter";
import { openPetSheet } from "@/scripts/pet-sheet";
import { isMobile, onBreakpointChange } from "@/scripts/ui/breakpoint";
import {
  buildInstagramPostCta,
  buildPendingCta,
  buildPhoneCta,
  buildUsernameCta,
} from "@/scripts/ui/contact-cta";
import { $, scheduleRender } from "@/scripts/ui/dom";
import { paintTime } from "@/scripts/ui/time";

/**
 * The grid of found pets and their detail card.
 *
 * The card is the photo and little else: whoever looks for their dog recognizes
 * it at a glance or not, so the list only has to fit on one screen and load fast.
 * The phone number is not painted here — it appears once, in the detail card
 * opened by the panel below, where someone has already decided it is theirs.
 */

/**
 * A pet's card, as an address. There is no page per pet — the site is static — so
 * the card is a parameter on the grid, the second on this page after `lugar`. It
 * is what travels in a batch's WhatsApp message: the recipient opens the card of
 * the animal they are being written about. Here and not in `pets-filter.ts`
 * because they filter nothing; boot reads them to pass to `focusPet`.
 */
export const PET_PATH = "/mascotas";
export const PET_PARAM = "mascota";

/**
 * This page is read on a phone at arm's length: chips use body text size,
 * not footnote size.
 */
const CHIP = "rounded-full border px-2.5 py-0.5 text-sm font-medium";

function kindOf(pet: Pet) {
  return PET_KINDS[pet.kind] ?? PET_KINDS.other;
}

/**
 * No sex, no chip: the finder could not tell, or published before it was asked.
 * A painted «no sé» helps nobody.
 */
function sexOf(pet: Pet) {
  return pet.sex ? (PET_SEXES[pet.sex] ?? null) : null;
}

function buildChip(pet: Pet): HTMLSpanElement {
  const chip = document.createElement("span");
  chip.className = `${CHIP} ${kindOf(pet).chip}`;
  chip.textContent = kindOf(pet).label;
  return chip;
}

function buildSexChip(pet: Pet): HTMLSpanElement | null {
  const sex = sexOf(pet);
  if (!sex) return null;
  const chip = document.createElement("span");
  chip.className = `${CHIP} ${sex.chip}`;
  chip.textContent = sex.label;
  return chip;
}

function buildChips(pet: Pet): HTMLSpanElement[] {
  const sex = buildSexChip(pet);
  return sex ? [buildChip(pet), sex] : [buildChip(pet)];
}

/**
 * Where the animal is, when it is somewhere with a name. Most rows have none —
 * whoever picks a dog up in the street keeps it at home — and then there is no
 * line at all: an empty row under the chips reads as a missing fact. Two lines
 * at most, so the name of a vet cannot stretch the card past the one beside it.
 */
function buildPlace(pet: Pet): HTMLDivElement | null {
  if (!pet.placeName) return null;
  const block = document.createElement("div");
  const label = document.createElement("p");
  label.className = "text-xs font-medium text-slate-500";
  label.textContent = "¿Dónde fue visto?";
  const place = document.createElement("p");
  place.className = "line-clamp-2 text-sm text-slate-600";
  place.textContent = pet.placeName;
  block.append(label, place);
  return block;
}

/**
 * The card and the detail ask for two sizes of the same object, by design: the
 * card paints a finger-sized square and need not download the whole photo, which
 * comes out of WhatsApp at 1200×1600. Whoever taps pays for the big bytes.
 */
function buildPhoto(
  pet: Pet,
  url: string,
  className: string,
): HTMLImageElement {
  const photo = document.createElement("img");
  photo.src = url;
  const sex = sexOf(pet);
  photo.alt = sex
    ? `${kindOf(pet).label} ${sex.label.toLowerCase()} encontrado`
    : `${kindOf(pet).label} encontrada`;
  photo.className = className;
  photo.loading = "lazy";
  photo.decoding = "async";
  return photo;
}

/**
 * The detail's photo frame, with its height set up front and the spinner turning
 * beneath. The detail's 800×800 is a separate transform from the one already
 * downloaded for the card: it is requested on tap, and until it answers the `img`
 * measures nothing. Without a frame the panel opened at chip height and jumped
 * when the bytes arrived, right above the contact button, the only thing to tap.
 *
 * The spinner is `mascotas.astro`'s, class for class: two waits on the same page
 * should not look different.
 */
const PHOTO_FRAME =
  "relative flex h-[50svh] w-full items-center justify-center overflow-hidden rounded-xl bg-slate-100";
const PHOTO_SPINNER =
  "h-8 w-8 animate-spin rounded-full border-2 border-slate-200 border-t-red-600";

function buildDetailPhoto(pet: Pet): {
  frame: HTMLDivElement;
  attach: () => void;
} {
  const frame = document.createElement("div");
  frame.className = PHOTO_FRAME;

  const spinner = document.createElement("span");
  spinner.className = PHOTO_SPINNER;
  spinner.setAttribute("aria-hidden", "true");

  const photo = buildPhoto(
    pet,
    pet.photoUrl,
    "absolute inset-0 h-full w-full object-contain opacity-0 transition-opacity duration-300",
  );

  photo.loading = "eager";
  photo.fetchPriority = "high";

  const settle = () => {
    spinner.remove();
    photo.classList.replace("opacity-0", "opacity-100");
  };
  photo.addEventListener("load", settle);
  photo.addEventListener("error", () => spinner.remove());

  frame.append(spinner);

  return {
    frame,
    attach() {
      if (photo.isConnected) return;
      frame.append(photo);
      if (photo.complete && photo.naturalWidth > 0) settle();
    },
  };
}

/**
 * The button of a pet, once its contact is known. The contact is one of the
 * three and never several: somebody who hides their number behind a WhatsApp
 * username has no phone to publish, and `wa.me` opens that chat just the same,
 * so the first two buttons read alike because they do the same thing. The third
 * does not: a pet that came off Instagram is reached at the post it appeared in,
 * and the button wears another colour so two identical buttons never leave it
 * unsaid which app opens.
 */
function buildContactCta(pet: Pet, contact: PetContact): HTMLAnchorElement {
  const message = petMessage(pet);
  if (contact.phone) return buildPhoneCta(contact.phone, message);
  if (contact.username) return buildUsernameCta(contact.username, message);
  return buildInstagramPostCta(contact.instagramUrl ?? "");
}

/**
 * The same button, before the contact arrives. The row carries no contact — two
 * revoked columns — but does carry `contact_type`, which says which app opens and
 * exposes nobody's data: without it the button guessed WhatsApp and Instagram
 * pets got a text and color change on hover, right above the only thing to tap.
 */
const PENDING_LABEL: Record<PetContactType, string> = {
  phone: "Escribir al WhatsApp",
  username: "Escribir al WhatsApp",
  instagram_post: "Ver publicación",
  instagram_profile: "Ver perfil",
};

function buildPetPendingCta(pet: Pet): HTMLButtonElement {
  const instagram = pet.contactType.startsWith("instagram");
  return buildPendingCta(PENDING_LABEL[pet.contactType], instagram);
}

/**
 * The resolved destination, opened without a synthetic `click`: several
 * browsers block a `target="_blank"` after an await.
 */
function openContact(url: string): void {
  if (!window.open(url, "_blank", "noopener")) location.href = url;
}

/**
 * A pet's button, which does not yet know where it leads when painted.
 *
 * The contact no longer travels with the list — two hundred rows were two hundred
 * phone numbers in one response — so it is fetched one at a time. Only when it is
 * fetched differs between the two widths: the mobile detail opens because someone
 * tapped that pet and the contact is what they came for, so it is fetched at once;
 * the desktop card sits in a grid of twenty and fetching on paint would be exactly
 * what was removed, so it waits for the mouse or tab, which always precede a
 * click.
 *
 * A tap before it arrives is not lost: the button resolves and opens. If it never
 * arrives — offline, pet withdrawn while viewing — it stays as is, which is what a
 * button that cannot deliver should do.
 */
function buildPetCta(
  pet: Pet,
  eager: boolean,
  hover?: HTMLElement,
): HTMLElement {
  const known = getPetContact(pet.id);
  if (known) return buildContactCta(pet, known);

  const pending = buildPetPendingCta(pet);
  let asked: Promise<PetContact | null> | null = null;

  const resolve = () => (asked ??= fetchPetContact(pet.id));

  const settle = async (): Promise<HTMLAnchorElement | null> => {
    const contact = await resolve();
    if (!contact || !pending.isConnected) return null;
    const cta = buildContactCta(pet, contact);
    pending.replaceWith(cta);
    return cta;
  };

  pending.addEventListener("focus", () => void settle());
  pending.addEventListener("click", () => {
    void settle().then((cta) => cta && openContact(cta.href));
  });

  (hover ?? pending).addEventListener("pointerenter", () => void settle());

  if (eager) void settle();
  return pending;
}

/**
  * The first message already written, for a batch's pets: they share one chat, so
  * the recipient cannot tell twenty messages about twenty animals apart. The code
  * is the one they already use in their own register, and the link opens this
  * same card — `wa.me` carries no attachments, only text, so the photo can only
  * travel as an address.
 *
 * Without a code there is no register and no card to link to, so the message is
 * only the reason for writing: whoever published from the form answers about
 * their own pet and needs nothing to tell it apart.
 */
function petMessage(pet: Pet): string {
  if (!pet.refCode)
    return "Hola, escribo por la mascota que vi en dondeayudar.com.co";
  const link = `${location.origin}${PET_PATH}?${PET_PARAM}=${encodeURIComponent(pet.refCode)}`;
  return `Hola, escribo por la mascota ${pet.refCode} que vi en dondeayudar.com.co:\n${link}`;
}

function buildDetail(pet: Pet): {
  detail: HTMLElement;
  attachPhoto: () => void;
} {
  const detail = document.createElement("div");
  detail.className = "space-y-3";

  const { frame, attach } = buildDetailPhoto(pet);
  detail.append(frame);

  const when = document.createElement("p");
  when.className = "text-sm text-slate-500";
  paintTime(when, pet.createdAt, "Encontrada ");

  const meta = document.createElement("div");
  meta.className = "flex flex-wrap items-center gap-2";
  meta.append(...buildChips(pet));

  const place = buildPlace(pet);

  const cta = ARCHIVE ? [] : [buildPetCta(pet, true)];
  detail.append(when, meta, ...(place ? [place] : []), ...cta);
  return { detail, attachPhoto: attach };
}

function showPetSheet(pet: Pet): void {
  const { detail, attachPhoto } = buildDetail(pet);
  openPetSheet(detail, attachPhoto);
}

/**
 * `h-full` on a grid child, and the grid stretches its rows: two cards side by
 * side measure the same even when one has no place and the other carries two
 * lines of vet name. Without it the shorter footer shrank its card and the row
 * came out stepped.
 */
const CARD =
  "flex h-full w-full flex-col overflow-hidden rounded-xl border border-slate-200 bg-white text-left shadow-sm transition";

function buildCardFooter(pet: Pet): HTMLDivElement {
  const footer = document.createElement("div");

  footer.className =
    "flex flex-1 flex-col items-start justify-between gap-4 p-3";
  const when = document.createElement("span");
  when.className = "text-xs text-slate-500";
  paintTime(when, pet.createdAt);

  const chips = document.createElement("div");
  chips.className = "flex flex-wrap items-center gap-1";
  chips.append(...buildChips(pet));

  const head = document.createElement("div");
  head.className = "flex flex-col items-start gap-4";
  const place = buildPlace(pet);
  head.append(chips, ...(place ? [place] : []));
  footer.append(head, when);
  return footer;
}

/**
 * The mobile card: all of it is the button that opens the detail. The white around
 * the photo is half the area a finger reaches, and the phone does not fit here — a
 * row of cards with a green button each is a screen of green buttons — so the
 * contact lives once, in the detail.
 */
function buildTapCard(pet: Pet): HTMLButtonElement {
  const card = document.createElement("button");
  card.type = "button";
  card.className = `${CARD} hover:border-slate-300`;
  card.addEventListener("click", () => showPetSheet(pet));
  card.append(
    buildPhoto(pet, pet.thumbUrl, "aspect-square w-full object-cover"),
    buildCardFooter(pet),
  );
  return card;
}

/**
 * The desktop one: nothing to tap and WhatsApp in view. With a mouse there is no
 * space or steps to save — the grid already fits and the panel below was an extra
 * stop to reach the one datum that matters — and the CTA is a link, which inside a
 * button would not be valid HTML.
 */
function buildOpenCard(pet: Pet): HTMLElement {
  const card = document.createElement("article");
  card.className = CARD;
  const body = document.createElement("div");
  body.className = "px-3 pb-3";
  body.append(buildPetCta(pet, false, card));
  card.append(
    buildPhoto(pet, pet.thumbUrl, "aspect-square w-full object-cover"),
    buildCardFooter(pet),
    ...(ARCHIVE ? [] : [body]),
  );
  return card;
}

export type PetsGrid = {
  setFilter(next: PetsFilter): void;
  /**
   * Takes whoever arrives from a message to the pet they are being written about.
   * On mobile it opens the card, same as tapping; on desktop there is no card to
   * open — the card has its own button — so it brings it into view and marks it
   * briefly. A code that does not exist (a withdrawn pet, an old link) does
   * nothing.
   */
  focusPet(refCode: string): void;
};

/**
 * The ring that says which one it is, and how long it lasts before the card
 * returns to the row. Classes are literal: Tailwind's scanner reads this as text.
 */
const FOCUS_RING = ["ring-2", "ring-red-500", "ring-offset-2", "rounded-xl"];
const FOCUS_MS = 2600;

const PAGE = 24;
const AHEAD = "800px 0px";

export function initPetsGrid(): PetsGrid {
  const grid = $<HTMLUListElement>("pets-grid");
  const panel = $<HTMLDivElement>("pets-state");
  const spinner = $<HTMLSpanElement>("pets-spinner");
  const empty = $<HTMLParagraphElement>("pets-empty");
  const total = $<HTMLSpanElement>("pets-count");
  const sentinel = $<HTMLDivElement>("pets-more");

  const entered = new Set<string>();
  let filter: PetsFilter = DEFAULT_PETS_FILTER;
  let shown = PAGE;

  function matching(): Pet[] {
    return getPets().filter((pet) => matchesPetsFilter(pet, filter));
  }

  /**
   * While pets are on their way «no hay mascotas» cannot be said: it would be a
   * lie, and whoever is looking for theirs would read it as a final no.
   */
  function paintEmptyState(matches: number, published: number) {
    const { state, message } = getPetsState();
    if (matches > 0 && state !== "error") {
      panel.classList.add("hidden");
      return;
    }
    panel.classList.remove("hidden");
    spinner.hidden = state !== "loading";
    if (state === "error") {
      empty.textContent = message ?? "No se pudieron cargar las mascotas.";
      empty.className = "text-center text-sm text-red-600";
      return;
    }
    empty.className = "text-center text-sm text-slate-500";
    if (state === "loading") {
      empty.textContent = "Cargando mascotas…";
      return;
    }

    empty.textContent =
      published > 0
        ? "Ninguna mascota coincide con el filtro."
        : "Todavía no hay mascotas publicadas.";
  }

  function buildItems(pets: Pet[]): HTMLLIElement[] {
    let fresh = 0;

    return pets.map((pet) => {
      const item = document.createElement("li");
      if (!entered.has(pet.id)) {
        entered.add(pet.id);
        item.dataset.enter = "";
        item.style.animationDelay = `${Math.min(fresh, 11) * 0.11}s`;
        fresh += 1;
      }

      item.dataset.petId = pet.id;
      item.append(isMobile() ? buildTapCard(pet) : buildOpenCard(pet));
      return item;
    });
  }

  const watcher = new IntersectionObserver(
    (entries) => {
      if (entries.some((entry) => entry.isIntersecting)) grow();
    },
    { rootMargin: AHEAD },
  );

  function arm(matches: number) {
    watcher.unobserve(sentinel);
    if (matches > shown) watcher.observe(sentinel);
  }

  function grow() {
    const pets = matching();
    const next = pets.slice(shown, shown + PAGE);
    shown += next.length;
    if (next.length) grid.append(...buildItems(next));
    arm(pets.length);
  }

  function render() {
    const published = getPets();
    const pets = matching();
    total.textContent = String(pets.length);

    grid.replaceChildren(...buildItems(pets.slice(0, shown)));

    paintEmptyState(pets.length, published.length);
    arm(pets.length);
  }

  const scheduled = scheduleRender(render);
  onPets(scheduled);

  onPetsState(scheduled);

  onBreakpointChange(scheduled);

  render();

  return {
    setFilter(next) {
      filter = next;

      entered.clear();
      shown = PAGE;
      scheduled();
    },

    focusPet(refCode) {
      const pet = getPets().find((candidate) => candidate.refCode === refCode);
      if (!pet) return;

      if (isMobile()) {
        showPetSheet(pet);
        return;
      }

      const index = matching().findIndex(
        (candidate) => candidate.id === pet.id,
      );
      if (index < 0) return;

      if (index >= shown) {
        shown = index + PAGE;
        render();
      }

      requestAnimationFrame(() => {
        const item = grid.querySelector<HTMLLIElement>(
          `[data-pet-id="${CSS.escape(pet.id)}"]`,
        );
        if (!item) return;
        item.scrollIntoView({ behavior: "smooth", block: "center" });
        item.classList.add(...FOCUS_RING);
        setTimeout(() => item.classList.remove(...FOCUS_RING), FOCUS_MS);
      });
    },
  };
}
