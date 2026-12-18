import gsap from "gsap";
import {
  CATEGORIES,
  CHIP_OFF,
  chipClass,
  chipOnClass,
} from "@/scripts/resources";
import { $, clearError, showError } from "@/scripts/ui/dom";

/**
 * The catalog supply picker. Shared by the need report — what is missing on that
 * block — and the collection point registration — what they receive there: both
 * name the same thing, so both store the same text.
 *
 * A factory, like `location-picker`, for the same reason: both forms are in the
 * DOM at once, so each gets an id prefix. What they do not share is when it
 * folds — each form decides that from its own tab.
 */
export type ResourcePicker = {
  values(): string[];

  clear(): void;
  /**
   * Replaces the selection — filling the form from an already-registered point.
   * Truncates at `max`, the same ceiling a tap respects.
   */
  setValues(values: string[]): void;

  collapse(): void;
  showError(message: string): void;
  clearError(): void;
};

export type ResourcePickerOptions = {
  /**
   * How many supplies fit. It is the column's `check`: twenty in
   * `reports.resources`, eighty in `centers.donations`. Without the brake here,
   * going over comes back as «no se pudo guardar» and nobody knows why.
   */
  max: number;
};

const reduceMotion = window.matchMedia(
  "(prefers-reduced-motion: reduce)",
).matches;

export function createResourcePicker(
  prefix: string,
  { max }: ResourcePickerOptions,
): ResourcePicker {
  const presetChips = $<HTMLDivElement>(`${prefix}-preset-chips`);
  const selectedResources = $<HTMLDivElement>(`${prefix}-selected-resources`);
  const resourcesError = $<HTMLParagraphElement>(`${prefix}-resources-error`);

  const resources = new Set<string>();

  function collapse() {
    presetChips.querySelectorAll("details").forEach((panel) => {
      panel.open = false;
    });
  }

  function syncPresetChips() {
    presetChips
      .querySelectorAll<HTMLButtonElement>("[data-preset]")
      .forEach((chip) => {
        const active = resources.has(chip.dataset.preset as string);
        chip.className = active ? chipOnClass(chip.dataset.category) : CHIP_OFF;
        chip.setAttribute("aria-pressed", String(active));
      });
    syncCategoryCounts();
  }

  function syncCategoryCounts() {
    for (const category of CATEGORIES) {
      const badge = presetChips.querySelector<HTMLElement>(
        `[data-count="${category.id}"]`,
      );
      if (!badge) continue;
      const selected = category.items.filter((item) =>
        resources.has(item.trim()),
      ).length;
      badge.textContent =
        selected === 0
          ? String(category.items.length)
          : selected === 1
            ? "1 elegido"
            : `${selected} elegidos`;

      badge.className =
        selected > 0 ? "text-xs font-bold" : "text-xs opacity-70";
    }
    syncSelectAllButtons();
  }

  function isWholeCategorySelected(items: string[]): boolean {
    return items.every((item) => resources.has(item.trim()));
  }

  function syncSelectAllButtons() {
    for (const category of CATEGORIES) {
      const button = presetChips.querySelector<HTMLButtonElement>(
        `[data-select-all="${category.id}"]`,
      );
      if (!button) continue;
      const whole = isWholeCategorySelected(category.items);
      button.textContent = whole ? "Quitar todo" : "Seleccionar todo";
      button.setAttribute("aria-pressed", String(whole));
    }
  }

  /**
   * The whole category in one tap. Whoever reports a whole building needs half a
   * family of supplies, not one chip: twenty-five taps with a phone in one hand is
   * not something anyone does on the street.
   */
  function toggleCategory(categoryId: string) {
    const category = CATEGORIES.find((c) => c.id === categoryId);
    if (!category) return;
    const items = category.items.map((item) => item.trim());

    if (isWholeCategorySelected(category.items)) {
      for (const item of items) resources.delete(item);
      renderSelectedResources();
      return;
    }

    let full = false;
    for (const item of items) {
      if (resources.size >= max && !resources.has(item)) {
        full = true;
        continue;
      }
      resources.add(item);
    }

    renderSelectedResources();
    if (full) showError(resourcesError, `Máximo ${max} insumos.`);
  }

  function renderSelectedResources() {
    selectedResources.replaceChildren();
    for (const resource of resources) {
      const tag = document.createElement("span");
      tag.className = `inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium ${chipClass(resource)}`;
      tag.textContent = resource;

      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "opacity-50 transition hover:opacity-100";
      remove.setAttribute("aria-label", `Quitar ${resource}`);
      remove.textContent = "×";
      remove.addEventListener("click", () => toggleResource(resource, false));

      tag.append(remove);
      selectedResources.append(tag);
    }
    if (resources.size > 0) clearError(resourcesError);
    syncPresetChips();
  }

  function toggleResource(resource: string, force?: boolean) {
    const shouldAdd = force ?? !resources.has(resource);
    if (shouldAdd) {
      if (resources.size >= max && !resources.has(resource)) {
        showError(resourcesError, `Máximo ${max} insumos.`);
        return;
      }
      resources.add(resource);
    } else {
      resources.delete(resource);
    }
    renderSelectedResources();
  }

  presetChips.addEventListener("click", (event) => {
    const target = event.target as HTMLElement;

    const selectAll = target.closest<HTMLButtonElement>("[data-select-all]");
    if (selectAll) {
      event.preventDefault();
      const categoryId = selectAll.dataset.selectAll as string;
      toggleCategory(categoryId);
      if (!reduceMotion) {
        const chips = presetChips.querySelectorAll(
          `[data-preset][data-category="${categoryId}"]`,
        );
        gsap.fromTo(
          chips,
          { scale: 0.92 },
          { scale: 1, duration: 0.25, ease: "back.out(3)", stagger: 0.02 },
        );
      }
      return;
    }

    const chip = target.closest<HTMLButtonElement>("[data-preset]");
    if (!chip) return;
    toggleResource(chip.dataset.preset as string);
    if (!reduceMotion) {
      gsap.fromTo(
        chip,
        { scale: 0.92 },
        { scale: 1, duration: 0.25, ease: "back.out(3)" },
      );
    }
  });

  collapse();
  renderSelectedResources();

  return {
    values: () => [...resources],
    clear() {
      resources.clear();
      renderSelectedResources();
    },
    setValues(values) {
      resources.clear();
      for (const value of values.slice(0, max)) resources.add(value);
      renderSelectedResources();
    },
    collapse,
    showError: (message) => showError(resourcesError, message),
    clearError: () => clearError(resourcesError),
  };
}
