import { hasDepartmental, type Snapshot } from "@/scripts/stats";
import { supabase } from "@/scripts/supabase";
import { createEmitter } from "@/scripts/data/emitter";
import { bindTable, type RealtimePayload } from "@/scripts/data/live";

/**
 * Stats — the emergency tallies, one snapshot per row.
 *
 * The only read-only store in the project: the table has no insert, update or
 * delete policy, so there is nothing to push. A maintainer writes with SQL and it
 * arrives via realtime, which is exactly why this is a table and not a JSON in
 * `public/`: the UNGRD published a new tally every weekday, and fixing a number
 * must not need a deploy.
 *
 * The latest snapshots are kept, not just the newest, because the card builds two
 * blocks with different dates: the national total comes from the newest snapshot
 * and the per-department breakdown from the newest one that carries it, which is
 * not the same. They are never mixed into one number — each block shows its own.
 */
type Row = {
  id: string;
  source: string;
  source_url: string | null;
  cut_at: string;
  figures: unknown;
  created_at: string | null;
};

const TABLE = "stats";

/**
 * How many snapshots to fetch. One is not enough — the breakdown can be two
 * tallies back — and fetching all grows unbounded: the table gains a row a day
 * and nobody looks at last month's tally from the map.
 */
const RECENT_CUTS = 10;

let cache: Snapshot[] = [];
const changes = createEmitter<Snapshot[]>();

function emit(): void {
  changes.emit(cache);
}

/**
 * Only what can be painted. `figures` comes from `jsonb`, so it arrives as
 * whatever is in the row: it is filtered to numbers and the rest is dropped, same
 * as `isRow` in `data/centers.ts` does with a column it does not understand.
 */
function isRow(value: unknown): value is Row {
  const r = value as Row;
  return (
    !!r &&
    typeof r.id === "string" &&
    typeof r.source === "string" &&
    typeof r.cut_at === "string" &&
    !!r.figures &&
    typeof r.figures === "object" &&
    !Array.isArray(r.figures)
  );
}

function numbers(figures: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [key, value] of Object.entries(figures as Record<string, unknown>))
    if (typeof value === "number" && Number.isFinite(value)) out[key] = value;
  return out;
}

function fromRow(row: Row): Snapshot {
  return {
    id: row.id,
    source: row.source,
    sourceUrl: row.source_url ?? undefined,
    cutAt: row.cut_at,
    figures: numbers(row.figures),
  };
}

function sorted(list: Snapshot[]): Snapshot[] {
  return [...list].sort((a, b) => b.cutAt.localeCompare(a.cutAt));
}

export const onStats = changes.on;

export function getNationalCut(): Snapshot | null {
  return cache[0] ?? null;
}

/**
 * The newest snapshot that carries a per-department breakdown, which is almost
 * never the same as the total's: the 15 August tally did not publish it and the
 * 13th did.
 */
export function getDepartmentCut(): Snapshot | null {
  return cache.find(hasDepartmental) ?? null;
}

export async function loadStats(): Promise<void> {
  if (!supabase) return;
  const { data, error } = await supabase
    .from(TABLE)
    .select("*")
    .order("cut_at", { ascending: false })
    .limit(RECENT_CUTS);
  if (error) throw error;
  cache = sorted((data ?? []).filter(isRow).map(fromRow));
  emit();
}

function applyRealtime(payload: RealtimePayload): void {
  if (payload.eventType === "DELETE") {
    const id = (payload.old as { id?: string } | null)?.id;
    if (!id) return;
    cache = cache.filter((snapshot) => snapshot.id !== id);
    emit();
    return;
  }

  if (!isRow(payload.new)) return;
  const snapshot = fromRow(payload.new);
  cache = sorted([
    ...cache.filter((s) => s.id !== snapshot.id),
    snapshot,
  ]).slice(0, RECENT_CUTS);
  emit();
}

bindTable(TABLE, applyRealtime);
