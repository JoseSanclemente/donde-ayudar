/**
 * Colombian street-address parser.
 *
 * A Cali address is a grid coordinate, not a label:
 *
 *   Calle 8B # 45-17  =  on Calle 8B, at the crossing with Carrera 45,
 *                        17 m from that corner.
 *
 * So the parser returns the two crossing streets and the distance to the
 * corner, which is what `grid.ts` needs to compute the point.
 */

export type CaliAddress = {
  via: string[];

  cross: string[];

  placa: number | null;

  label: string;
  /**
   * What is left unread after the street and plate, normalized. Almost always
   * empty; when not, usually the municipality ("..., Yumbo").
   */
  rest: string;
};

/**
 * Nominatim and the local index use full names: without expanding local
 * abbreviations ("Cra. 56") the street cannot be matched.
 */
const ABBREVIATIONS: Array<[RegExp, string]> = [
  [/\bak\b/g, "avenida carrera"],
  [/\bac\b/g, "avenida calle"],
  [/\b(cra|cr|kra|kr|krra|carr|k)\b/g, "carrera"],
  [/\b(cll|cl|clle|ca)\b/g, "calle"],
  [/\b(av|avda|avd|ave)\b/g, "avenida"],
  [/\b(dg|diag)\b/g, "diagonal"],
  [/\b(tv|tr|trans|transv)\b/g, "transversal"],
  [/\b(autop)\b/g, "autopista"],
];

const NOISE =
  /\b(barrio|b\/|apto|apartamento|torre|bloque|casa|interior|int|piso|conjunto|urbanizacion|urbanización|edificio|cali|valle del cauca|colombia)\b.*$/;

const CARDINALS: Record<string, string> = {
  n: "Norte",
  s: "Sur",
  e: "Este",
  o: "Oeste",
  w: "Oeste",
  norte: "Norte",
  sur: "Sur",
  este: "Este",
  oeste: "Oeste",
};

const VIA_TYPES = [
  "avenida carrera",
  "avenida calle",
  "carrera",
  "calle",
  "avenida",
  "diagonal",
  "transversal",
] as const;

/**
 * Streets run east-west and avenues north-south, so an address always crosses
 * the opposite family. Diagonals and transversals are the same grid rotated;
 * a bare avenue in north Cali behaves like a carrera ("Avenida 6 Norte").
 */
const CROSS_TYPES: Record<string, string[]> = {
  calle: ["Carrera", "Avenida Carrera", "Transversal", "Avenida"],
  "avenida calle": ["Carrera", "Avenida Carrera", "Transversal", "Avenida"],
  diagonal: ["Transversal", "Carrera", "Avenida Carrera"],
  carrera: ["Calle", "Avenida Calle", "Diagonal"],
  "avenida carrera": ["Calle", "Avenida Calle", "Diagonal"],
  transversal: ["Diagonal", "Calle", "Avenida Calle"],
  avenida: ["Calle", "Avenida Calle", "Diagonal"],
};

const titleCase = (value: string) =>
  value.replace(/\b\w/g, (character) => character.toUpperCase());

function normalize(input: string): string {
  let value = input.toLowerCase();

  value = value.replace(/[.,]/g, " ");

  value = value.replace(/\bn(o|ro)\b\s*(?=[\d#])/g, "#");
  for (const [pattern, replacement] of ABBREVIATIONS) {
    value = value.replace(pattern, replacement);
  }
  value = value.replace(NOISE, " ");
  return value.replace(/\s+/g, " ").trim();
}

function buildName(
  type: string,
  number: string,
  letter: string,
  bis: boolean,
  cardinal: string,
): string {
  const parts = [type, ` ${number}${letter.toUpperCase()}`];
  if (bis) parts.push(" Bis");
  if (cardinal) parts.push(` ${cardinal}`);
  return parts.join("");
}

const unique = (values: string[]) => [...new Set(values.filter(Boolean))];

type Token = { number: string; letter: string; bis: boolean; cardinal: string };

/**
 * Every way the segment may be written in OSM, from most literal to loosest.
 * Resolves the first one present in the index.
 */
function candidates(
  types: string[],
  token: Token,
  inherited: string,
): string[] {
  const names: string[] = [];

  for (const type of types) {
    const cardinal = token.cardinal || inherited;
    names.push(
      buildName(type, token.number, token.letter, token.bis, cardinal),
    );
    // "6N" is ambiguous: the letter N or the cardinal ("Avenida 6 Norte").
    const asCardinal = CARDINALS[token.letter.toLowerCase()];
    if (asCardinal) {
      names.push(buildName(type, token.number, "", token.bis, asCardinal));
    }
    // Last resort: "Calle 3D" is not mapped but "Calle 3" is, and the block is
    // the same for locating the corner.
    if (token.letter || token.bis) {
      names.push(buildName(type, token.number, "", false, cardinal));
    }
    // A written cardinal is never dropped: north Cali numbers separately, and
    // "Calle 5 Norte" resolved as "Calle 5" lands ten kilometers off. A
    // cardinal inherited from the other street is a guess and may be dropped.
    if (!token.cardinal) {
      names.push(buildName(type, token.number, token.letter, token.bis, ""));
      if (token.letter || token.bis) {
        names.push(buildName(type, token.number, "", false, ""));
      }
    }
  }

  return unique(names);
}

const LETTER = "([a-z](?![a-z]))?";
const CARDINAL = "(norte|sur|este|oeste)?";

const VIA_PATTERN = new RegExp(
  `^(${VIA_TYPES.join("|")})\\s*` + // street type
    `(\\d+)\\s*${LETTER}\\s*` + //    number and letter
    `(bis)?\\s*` + //                 bis
    `${CARDINAL}`, //                 cardinal
);

/**
 * "# 45-17", "#45 - 17", "# 45 17" and even "# Carrera 45": what follows the
 * hash is the crossing street, what follows the dash is the meters.
 * Cali writes it all these ways.
 */
const PLACA_PATTERN = new RegExp(
  `#\\s*(?:(?:${VIA_TYPES.join("|")})\\s*)?` + // crossing type, mostly implicit
    `(\\d+)\\s*${LETTER}\\s*(bis)?\\s*${CARDINAL}` + // the crossing
    `(?:\\s*[-–]\\s*|\\s+)(\\d+)`, //                 meters to the corner
);

/** No hash: "Calle 8B 45-17". The dash is the only giveaway. */
const BARE_PLACA_PATTERN = new RegExp(
  `^\\s*(\\d+)\\s*${LETTER}\\s*[-–]\\s*(\\d+)`,
);

/** Crossing only, no meters: "Calle 6A # 31" locates the corner and nothing more. */
const CORNER_PATTERN = new RegExp(
  `#\\s*(?:(?:${VIA_TYPES.join("|")})\\s*)?(\\d+)\\s*${LETTER}\\s*(bis)?\\s*${CARDINAL}`,
);

/** `end` is where the plate ends inside the segment, so the tail can be cut. */
type Placa = { token: Token; metres: number; end: number };

function parsePlaca(rest: string): Placa | null {
  const full = PLACA_PATTERN.exec(rest);
  if (full) {
    const [, number, letter, bis, cardinal, metres] = full;
    return {
      token: {
        number,
        letter: letter ?? "",
        bis: Boolean(bis),
        cardinal: cardinal ? CARDINALS[cardinal] : "",
      },
      metres: Number(metres),
      end: full.index + full[0].length,
    };
  }

  const bare = BARE_PLACA_PATTERN.exec(rest);
  if (bare) {
    const [, number, letter, metres] = bare;
    return {
      token: { number, letter: letter ?? "", bis: false, cardinal: "" },
      metres: Number(metres),
      end: bare.index + bare[0].length,
    };
  }

  const corner = CORNER_PATTERN.exec(rest);
  if (corner) {
    const [, number, letter, bis, cardinal] = corner;
    return {
      token: {
        number,
        letter: letter ?? "",
        bis: Boolean(bis),
        cardinal: cardinal ? CARDINALS[cardinal] : "",
      },
      metres: 0,
      end: corner.index + corner[0].length,
    };
  }

  return null;
}

/**
 * Words that add nothing without naming a place: the long form of a corner
 * ("Calle 5 con Carrera 100") has no plate, so the whole crossing lands in
 * `rest` and must be discounted before checking for a municipality.
 */
const CONNECTORS =
  /\b(con|esquina|esq|cruce|entre|y|sector|via|vía|frente|al?)\b/g;

/**
 * A word of three or more letters among what is left. The threshold separates
 * a municipality from the junk left by noise trimming: "2do piso" loses
 * "piso" to `NOISE` and leaves a "2do" that names nothing.
 */
const CITY_WORD = /[a-záéíóúñü]{3,}/;

/** Something that names a place remains, after discounting streets and connectors. */
function hasCityWord(leftovers: string): boolean {
  const words = leftovers
    .replace(new RegExp(`\\b(${VIA_TYPES.join("|")})\\b`, "g"), " ")
    .replace(CONNECTORS, " ");
  return CITY_WORD.test(words);
}

/**
 * Whether the address names a municipality the local indexes cannot serve.
 * `NOISE` already ate "cali", "valle del cauca", "colombia" and complements
 * ("barrio", "apto", "torre"), so what remains after reading the nomenclature
 * is, in practice, another municipality.
 *
 * Not a comma guess: it is what the parser could not consume from a well-formed
 * address, so "Calle 15 # 31-20 Yumbo" counts like "Calle 15 # 31-20, Yumbo".
 *
 * Needed because the indexes cover Cali only, and resolving a Yumbo plate
 * against them does not fail: it returns a Cali point that looks exact. A
 * place written by name ("Lomitas, La Cumbre") does not come here: it skips
 * the indexes and the second attempt in `geocode()` resolves it.
 */
export function namesAnotherCity(address: CaliAddress): boolean {
  return hasCityWord(address.rest);
}

export function parseAddress(input: string): CaliAddress | null {
  const value = normalize(input);
  const via = VIA_PATTERN.exec(value);
  if (!via) return null;

  const [matched, type, number, letter = "", bis, cardinalToken] = via;
  const cardinal = cardinalToken ? CARDINALS[cardinalToken] : "";
  const viaToken: Token = { number, letter, bis: Boolean(bis), cardinal };
  const viaCandidates = candidates([titleCase(type)], viaToken, "");
  const viaName = viaCandidates[0];

  const tail = value.slice(matched.length);
  const placa = parsePlaca(tail);
  if (!placa) {
    return {
      via: viaCandidates,
      cross: [],
      placa: null,
      label: viaName,
      rest: tail.replace(/^[\s,-]+/, "").trim(),
    };
  }

  const crossTypes = CROSS_TYPES[type] ?? CROSS_TYPES.calle;
  const { token, metres, end } = placa;

  return {
    via: viaCandidates,
    cross: candidates(crossTypes, token, cardinal),
    placa: metres,
    label: `${viaName} # ${token.number}${token.letter.toUpperCase()}-${metres}`,
    rest: tail
      .slice(end)
      .replace(/^[\s,-]+/, "")
      .trim(),
  };
}
