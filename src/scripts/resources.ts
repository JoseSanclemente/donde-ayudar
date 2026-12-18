export type ResourceCategory = {
  id: string;
  label: string;
  /**
   * Goes before the label, everywhere: `categoryTitle` glues them. Separate and
   * not inside `label` because the accordion paints it larger than the text and
   * needs its own element.
   */
  emoji: string;
  items: string[];

  chip: string;

  chipOn: string;
  /**
   * Subset of `items` that makes sense at a donation point. Today only used by
   * `categoryItemsEnPunto`, when expanding an old `recibe` saved by category: it
   * is what that point showed before, so it does not start promising what does
   * not happen there.
   */
  itemsEnPunto?: string[];
};

export const CATEGORIES: ResourceCategory[] = [
  {
    id: "herramientas",
    label: "Protección personal",
    emoji: "🧤",
    items: [
      "Cascos",
      "Chalecos",
      "Gafas",
      "Guantes de construcción",
      "Tapabocas N95",
    ],
    chip: "border-amber-800 bg-amber-50 text-amber-800",
    chipOn: "border-amber-500 bg-amber-500 text-white",
  },
  {
    id: "rescate",
    label: "Rescate y escombros",
    emoji: "⛏️",
    items: [
      "Baldes",
      "Cinceles",
      "Cintas de seguridad",
      "Costales",
      "Discos de pulidora para varilla",
      "Palas",
      "Percutores",
      "Picas",
      "Porras",
      "Seguetas",
    ],
    chip: "border-orange-800 bg-orange-50 text-orange-800",
    chipOn: "border-orange-600 bg-orange-600 text-white",
  },
  {
    id: "logistica",
    label: "Logística y energía",
    emoji: "🔦",
    items: [
      "ACPM",
      "Bancos de energía (Powerbank)",
      "Baños portátiles",
      "Carpas",
      "Cobijas ",
      "Colchonetas",
      "Extensiones",
      "Linternas",
      "Mangueras +10 metros",
      "Megáfonos",
      "Neveras de icopor",
      "Pilas AA",
      "Plantas eléctricas",
    ],
    chip: "border-cyan-800 bg-cyan-50 text-cyan-800",
    chipOn: "border-cyan-600 bg-cyan-600 text-white",
  },
  {
    id: "bebes",
    label: "Insumos para bebés",
    emoji: "🍼",
    items: [
      "Cremas para pañalitis",
      "Leche en polvo",
      "Pañales",
      "Suplementos nutricionales (Ensure)",
      "Toallitas húmedas",
    ],
    chip: "border-pink-800 bg-pink-50 text-pink-800",
    chipOn: "border-pink-500 bg-pink-500 text-white",
  },
  {
    id: "alimentos",
    label: "Alimentos",
    emoji: "🥫",
    items: [
      "Aceite",
      "Agua",
      "Alimentos preparados",
      "Arroz",
      "Bebidas energizantes",
      "Café",
      "Enlatados",
      "Granos",
      "Hielo",
      "Jugos",
    ],
    chip: "border-emerald-800 bg-emerald-50 text-emerald-800",
    chipOn: "border-emerald-600 bg-emerald-600 text-white",
  },
  {
    id: "primeros-auxilios",
    label: "Primeros auxilios",
    emoji: "🩹",
    items: [
      "Agua oxigenada",
      "Alcohol",
      "Caja de guantes de látex",
      "Esparadrapo",
      "Gasas",
      "Isodine",
      "Micropore",
      "Tijeras",
    ],
    chip: "border-sky-800 bg-sky-50 text-sky-800",
    chipOn: "border-sky-600 bg-sky-600 text-white",
  },
  {
    id: "medicamentos",
    label: "Insumos médicos y medicamentos",
    emoji: "💊",
    items: [
      "Acetaminofén",
      "Ambulancia",
      "Ampollas de dipirona",
      "Balas de oxígeno",
      "Cánulas",
      "Catéter #18 o #24",
      "Catéteres 14G y 20G",
      "Dextrosa al 5% y al 10%",
      "Diclofenaco",
      "Equipo de macrogoteo",
      "Meloxicam",
      "Pañales para adultos",
      "Pastas para la diarrea",
      "Piroxicam",
      "Solución salina",
    ],
    chip: "border-teal-800 bg-teal-50 text-teal-800",
    chipOn: "border-teal-600 bg-teal-600 text-white",
  },
  {
    id: "aseo-personal",
    label: "Aseo personal",
    emoji: "🧼",
    items: [
      "Cepillo de dientes",
      "Crema dental",
      "Jabón de cuerpo",
      "Papel higiénico",
      "Shampoo",
    ],
    chip: "border-blue-800 bg-blue-50 text-blue-800",
    chipOn: "border-blue-600 bg-blue-600 text-white",
  },
  {
    id: "mascotas",
    label: "Mascotas",
    emoji: "🐾",
    items: [
      "Alimento húmedo para mascotas",
      "Alimento seco para mascotas",
      "Arena para gatos",
      "Cánulas de oxígeno",
      "Correas para perros",
      "Fluimucil inyectable",
      "Guacales pequeños",
      "Guacales grandes",
      "Piperacilina",
      "Propofol",
      "Sondas endotraqueales 3.0 a 10",
      "Sondas urinarias o vesicales rígidas",
      "Suturas absorbibles",
      "Suturas no absorbibles",
      "Tapones heparinizados",
      "Tazobactam",
    ],
    chip: "border-fuchsia-800 bg-fuchsia-50 text-fuchsia-800",
    chipOn: "border-fuchsia-600 bg-fuchsia-600 text-white",
  },
  {
    id: "voluntarios",
    label: "Voluntarios",
    emoji: "🙋",
    items: [
      "Ayuda para organizar donaciones",
      "Cuidado de niños y adultos mayores",
      "Donantes de sangre",
      "Médicos y auxiliares de enfermería",
      "Operadores de máquinas pesadas",
      "Remover escombros",
      "Transporte de insumos",
    ],
    itemsEnPunto: ["Transporte de insumos", "Ayuda para organizar donaciones"],
    chip: "border-violet-800 bg-violet-50 text-violet-800",
    chipOn: "border-violet-600 bg-violet-600 text-white",
  },
];

const BY_ID = new Map(
  CATEGORIES.map((category) => [category.id, category] as const),
);

/**
 * Category ids that no longer exist, and what they became. An old `recibe`
 * saved by category (not by item) still says `salud`, and without this table
 * that collection point would fall to "Otros", gray, promising less than it
 * receives. No row migration needed: it is translated on read.
 */
const LEGACY_CATEGORY_IDS: Record<string, string[]> = {
  salud: ["primeros-auxilios", "medicamentos", "aseo-personal"],
};

/**
 * The catalog is handwritten text and some entries carry a trailing space, so
 * the key is trimmed and everyone asking trims too (`key`). Without that, a
 * report saved with the clean name and another with the space would be two
 * different resources: two chips, two colors, neither markable as covered by
 * the other.
 */
const BY_RESOURCE = new Map(
  CATEGORIES.flatMap((category) =>
    category.items.map((item) => [item.trim(), category] as const),
  ),
);

function key(resource: string): string {
  return resource.trim();
}

/**
 * The item text is the catalog key: if one resource appears in two categories,
 * the last wins silently (`BY_RESOURCE` overwrites it) and changes the color of
 * already-saved reports.
 *
 * Only runs in dev (see below). It used to run at build time, from the schema
 * of the content collection that no longer exists; dev is the next-closest
 * place, because it is where this catalog gets edited. In production a throw
 * here would take the whole map down over a chip color.
 */
export function assertUniqueItems(): void {
  const seen = new Map<string, string>();
  for (const category of CATEGORIES) {
    for (const item of category.items.map((name) => name.trim())) {
      const previous = seen.get(item);
      if (previous) {
        throw new Error(
          `El recurso «${item}» está repetido en las categorías «${previous}» y «${category.id}». Déjalo en una sola.`,
        );
      }
      seen.set(item, category.id);
    }
  }
}

if (import.meta.env.DEV) assertUniqueItems();

export const OTHER_CHIP = "border-slate-700 bg-slate-100 text-slate-700";
const OTHER_CHIP_ON = "border-slate-600 bg-slate-600 text-white";

export const COVERED_CHIP =
  "border-slate-400 bg-slate-100 text-slate-400 line-through";

/**
 * Neither blood banks nor shelters are catalog categories (not something an
 * affected building can ask for) but they are values of the curated-points
 * filter: they filter by point type, not by what is received. Each needs its
 * own pair of classes.
 */
export const SANGRE_FILTER = "sangre";
export const SANGRE_CHIP = "border-rose-800 bg-rose-50 text-rose-800";
const SANGRE_CHIP_ON = "border-rose-600 bg-rose-600 text-white";

export const ALBERGUE_FILTER = "albergue";
const ALBERGUE_CHIP_ON = "border-amber-600 bg-amber-600 text-white";

const RESERVED_CHIP_ON: Record<string, string> = {
  [SANGRE_FILTER]: SANGRE_CHIP_ON,
  [ALBERGUE_FILTER]: ALBERGUE_CHIP_ON,
};

export const CHIP_BASE =
  "chip rounded-full border px-3 py-1 text-xs font-medium transition";
export const CHIP_OFF = `${CHIP_BASE} border-slate-300 bg-white text-slate-700 hover:border-slate-400`;

export function chipClass(resource: string): string {
  return BY_RESOURCE.get(key(resource))?.chip ?? OTHER_CHIP;
}

export function categoryChip(categoryId: string): string {
  return BY_ID.get(categoryId)?.chip ?? OTHER_CHIP;
}

/**
 * The category name with its emoji in front, for where the heading is a single
 * line of text and cannot give the emoji its own size: the offers `<option>`,
 * an offer chip, a popup block. The accordion does not call this: it paints
 * the two parts separately.
 */
export function categoryTitle(categoryId: string): string {
  const category = BY_ID.get(categoryId);
  return category ? `${category.emoji} ${category.label}` : categoryId;
}

/**
 * The category an item belongs to. `byCategory` answers the same but splits a
 * whole list: the map filter asks about a single one.
 */
export function categoryIdOf(resource: string): string | undefined {
  return BY_RESOURCE.get(key(resource))?.id;
}

export function isCategoryId(value: string): boolean {
  return BY_ID.has(value) || value in LEGACY_CATEGORY_IDS;
}

/**
 * What goes in a category, seen from a donation point. It translates an old
 * `recibe`, saved by category and not by item: if the category declared an
 * `itemsEnPunto`, that rules (a collection point still receives "Voluntarios",
 * the list just does not promise what does not happen there). Names are
 * trimmed: the catalog is handwritten text and some entries carry a trailing
 * space.
 *
 * A category that was split answers for its heirs, joined: the same as what
 * that point showed before the split.
 */
export function categoryItemsEnPunto(categoryId: string): string[] {
  const heirs = LEGACY_CATEGORY_IDS[categoryId];
  if (heirs) return heirs.flatMap((id) => categoryItemsEnPunto(id));

  const category = BY_ID.get(categoryId);
  return (category?.itemsEnPunto ?? category?.items ?? []).map((item) =>
    item.trim(),
  );
}

export type CategoryBucket<T> = { id: string; label: string; items: T[] };

const OTHER_BUCKET = { id: "otros", label: "Otros" };

/**
 * Splits resources into their categories, in `CATEGORIES` order, leaving what
 * is not in the catalog at the end. Returns only categories with items: a zone
 * asks for five things, not all seven families.
 *
 * Generic on purpose: called both with `string[]` and with a zone's aggregated
 * resources, which carry their own covered state.
 */
export function byCategory<T>(
  items: T[],
  nameOf: (item: T) => string,
): CategoryBucket<T>[] {
  const buckets = new Map<string, T[]>();
  for (const item of items) {
    const id = BY_RESOURCE.get(key(nameOf(item)))?.id ?? OTHER_BUCKET.id;
    const bucket = buckets.get(id) ?? [];
    bucket.push(item);
    buckets.set(id, bucket);
  }

  const ordered = [...CATEGORIES, OTHER_BUCKET];
  return ordered
    .filter((category) => buckets.has(category.id))
    .map((category) => ({
      id: category.id,

      label: BY_ID.has(category.id)
        ? categoryTitle(category.id)
        : category.label,
      items: buckets.get(category.id) as T[],
    }));
}

export function chipOnClass(categoryId: string | undefined): string {
  const reserved = categoryId ? RESERVED_CHIP_ON[categoryId] : undefined;
  if (reserved) return `${CHIP_BASE} ${reserved}`;
  const category = categoryId ? BY_ID.get(categoryId) : undefined;
  return `${CHIP_BASE} ${category?.chipOn ?? OTHER_CHIP_ON}`;
}
