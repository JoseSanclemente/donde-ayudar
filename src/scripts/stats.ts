/**
 * The emergency figures: which number exists, what it is called and in what
 * order.
 *
 * Lives here and not in the feature for the same reason as `resources.ts`,
 * `volunteers.ts` and `pets-filter.ts`: the catalog belongs to the repo, not
 * the database. A `stats` row stores an object with the keys the source
 * published that day, and this list decides which are painted, with what label
 * and in what order. Adding a figure is one entry here plus the key in the SQL,
 * no migration.
 *
 * No Supabase, no DOM.
 */

export type Snapshot = {
  id: string;

  source: string;
  sourceUrl?: string;

  cutAt: string;

  figures: Record<string, number>;
};

export type Figure = {
  id: string;
  label: string;
  /**
   * The six shown large. The rest go in a compact list below: a card with
   * eighteen same-size numbers does not say which one matters.
   */
  headline: boolean;
  /**
   * Breakdown by department. It is also how the store finds the cut that
   * carries it: the latest balance publishes no breakdown and the August 13
   * one does, so the two blocks come from different rows and each carries its
   * own date.
   */
  departmental: boolean;
};

/**
 * The order is the card's. People first and then things, which is the order
 * they are read in: a death is not the same kind of datum as an aqueduct.
 */
export const FIGURES: Figure[] = [
  {
    id: "fallecidos",
    label: "Fallecidos",
    headline: true,
    departmental: false,
  },
  { id: "heridos", label: "Heridos", headline: true, departmental: false },
  {
    id: "desaparecidos",
    label: "Desaparecidos",
    headline: true,
    departmental: false,
  },
  {
    id: "personas_afectadas",
    label: "Personas afectadas",
    headline: true,
    departmental: false,
  },
  {
    id: "viviendas_destruidas",
    label: "Viviendas destruidas",
    headline: true,
    departmental: false,
  },
  {
    id: "viviendas_averiadas",
    label: "Viviendas averiadas",
    headline: true,
    departmental: false,
  },

  {
    id: "rescatados",
    label: "Personas rescatadas",
    headline: false,
    departmental: false,
  },
  {
    id: "familias_afectadas",
    label: "Familias afectadas",
    headline: false,
    departmental: false,
  },
  {
    id: "edificaciones_colapsadas",
    label: "Edificaciones colapsadas",
    headline: false,
    departmental: false,
  },
  {
    id: "sedes_educativas",
    label: "Sedes educativas afectadas",
    headline: false,
    departmental: false,
  },
  {
    id: "centros_salud",
    label: "Centros de salud afectados",
    headline: false,
    departmental: false,
  },
  {
    id: "centros_comunitarios",
    label: "Centros comunitarios afectados",
    headline: false,
    departmental: false,
  },
  { id: "vias", label: "Vías afectadas", headline: false, departmental: false },
  {
    id: "acueductos",
    label: "Acueductos afectados",
    headline: false,
    departmental: false,
  },
  {
    id: "puentes_vehiculares",
    label: "Puentes vehiculares afectados",
    headline: false,
    departmental: false,
  },
  {
    id: "puentes_peatonales",
    label: "Puentes peatonales afectados",
    headline: false,
    departmental: false,
  },
  {
    id: "aeropuertos",
    label: "Aeropuertos afectados",
    headline: false,
    departmental: false,
  },
  {
    id: "departamentos",
    label: "Departamentos afectados",
    headline: false,
    departmental: false,
  },
  {
    id: "municipios",
    label: "Municipios afectados",
    headline: false,
    departmental: false,
  },

  {
    id: "fallecidos_valle",
    label: "Valle del Cauca",
    headline: false,
    departmental: true,
  },
  {
    id: "fallecidos_risaralda",
    label: "Risaralda",
    headline: false,
    departmental: true,
  },
  {
    id: "fallecidos_choco",
    label: "Chocó",
    headline: false,
    departmental: true,
  },
  {
    id: "fallecidos_caldas",
    label: "Caldas",
    headline: false,
    departmental: true,
  },
  {
    id: "fallecidos_quindio",
    label: "Quindío",
    headline: false,
    departmental: true,
  },
];

const DEPARTMENTAL_IDS = new Set(
  FIGURES.filter((figure) => figure.departmental).map((figure) => figure.id),
);

export function hasDepartmental(snapshot: Snapshot): boolean {
  return Object.keys(snapshot.figures).some((key) => DEPARTMENTAL_IDS.has(key));
}

/**
 * The figures of the cut that this catalog knows how to name, in `FIGURES`
 * order.
 *
 * What the cut did not bring is skipped and what is not in the catalog is
 * ignored: a balance with a new key cannot break the card, just as a new column
 * does not invalidate a row in `data/centers.ts`.
 */
export function readFigures(
  snapshot: Snapshot,
  kind: "headline" | "rest" | "departmental",
): { id: string; label: string; value: number }[] {
  return FIGURES.filter((figure) => {
    if (kind === "departmental") return figure.departmental;
    if (figure.departmental) return false;
    return kind === "headline" ? figure.headline : !figure.headline;
  })
    .map((figure) => ({ ...figure, value: snapshot.figures[figure.id] }))
    .filter(
      (figure): figure is Figure & { value: number } =>
        typeof figure.value === "number" && Number.isFinite(figure.value),
    )
    .map(({ id, label, value }) => ({ id, label, value }));
}

export function formatFigure(value: number): string {
  return new Intl.NumberFormat("es-CO").format(Math.round(value));
}
