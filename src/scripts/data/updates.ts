import { MISSING_ENV_MESSAGE, supabase } from "@/scripts/supabase";
import { createEmitter } from "@/scripts/data/emitter";
import { errorMessage, reportError } from "@/scripts/data/errors";
import { bindTable, type RealtimePayload } from "@/scripts/data/live";
import { getUserId } from "@/scripts/data/session";
import { fetchAll } from "@/scripts/data/fetch-all";

/**
 * Updates: the city's logbook. One short line, with a time, in order.
 *
 * It is how people actually consume this — it comes from a WhatsApp group — and
 * it keeps a point fresh without anyone re-reporting it. No `update` in the
 * database on purpose: a logbook that can be rewritten stops being a logbook.
 */
export type Update = {
  id: string;
  body: string;

  reportId: string | null;
  createdAt: string;
  userId: string;
};

type Row = {
  id: string;
  user_id: string;
  report_id: string | null;
  body: string;
  created_at: string;
};

const TABLE = "updates";

let cache: Update[] = [];
const changes = createEmitter<Update[]>();

function emit(): void {
  changes.emit(cache);
}

function isRow(value: unknown): value is Row {
  const r = value as Row;
  return (
    !!r &&
    typeof r.id === "string" &&
    typeof r.user_id === "string" &&
    typeof r.body === "string" &&
    typeof r.created_at === "string"
  );
}

function fromRow(row: Row): Update {
  return {
    id: row.id,
    body: row.body,
    reportId: typeof row.report_id === "string" ? row.report_id : null,
    createdAt: row.created_at,
    userId: row.user_id,
  };
}

function sorted(updates: Update[]): Update[] {
  return [...updates].sort(
    (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt),
  );
}

export function getUpdates(): Update[] {
  return cache;
}

export function getUpdatesFor(reportId: string): Update[] {
  return cache.filter((update) => update.reportId === reportId);
}

/**
 * Index of the latest update per point. Rebuilt on each emission, not on each
 * query: the list asks once per group on every repaint.
 */
let latest = new Map<string, Update>();

function reindex(): void {
  latest = new Map();

  for (const update of cache) {
    if (update.reportId && !latest.has(update.reportId))
      latest.set(update.reportId, update);
  }
}

export function latestUpdateFor(reportId: string): Update | null {
  return latest.get(reportId) ?? null;
}

export const onUpdates = changes.on;

export function addUpdate(input: {
  body: string;
  reportId: string | null;
}): Update {
  const update: Update = {
    id: crypto.randomUUID(),
    body: input.body,
    reportId: input.reportId,
    createdAt: new Date().toISOString(),
    userId: getUserId() ?? "",
  };
  cache = [update, ...cache];
  reindex();
  emit();
  void push(update);
  return update;
}

async function push(update: Update): Promise<void> {
  if (!supabase) {
    dropLocally(update.id);
    reportError(MISSING_ENV_MESSAGE);
    return;
  }
  if (!getUserId()) {
    dropLocally(update.id);
    reportError("Aún no hay sesión. Recarga la página e inténtalo de nuevo.");
    return;
  }

  const { data, error } = await supabase
    .from(TABLE)
    .insert({
      id: update.id,
      user_id: update.userId,
      report_id: update.reportId,
      body: update.body,
    })
    .select()
    .single();

  if (error || !isRow(data)) {
    dropLocally(update.id);
    reportError(
      errorMessage(
        error,
        "No se pudo publicar la novedad. Revisa la conexión.",
      ),
    );
    return;
  }

  const saved = fromRow(data);
  cache = sorted([...cache.filter((u) => u.id !== saved.id), saved]);
  reindex();
  emit();
}

function dropLocally(id: string): void {
  cache = cache.filter((update) => update.id !== id);
  reindex();
  emit();
}

export function removeUpdate(id: string): void {
  const previous = cache.find((update) => update.id === id);
  dropLocally(id);
  if (!previous) return;
  void (async () => {
    if (!supabase) return;
    const { error } = await supabase.from(TABLE).delete().eq("id", id);
    if (!error) return;
    cache = sorted([...cache, previous]);
    reindex();
    emit();
    reportError(
      "Solo puedes borrar las novedades que publicaste en este navegador.",
    );
  })();
}

export async function loadUpdates(): Promise<void> {
  if (!supabase) return;
  const data = await fetchAll<unknown>((from, to) =>
    supabase!
      .from(TABLE)
      .select("*")
      .order("created_at", { ascending: false })
      .order("id")
      .range(from, to),
  );
  cache = data.filter(isRow).map(fromRow);
  reindex();
  emit();
}

function applyRealtime(payload: RealtimePayload): void {
  if (payload.eventType === "DELETE") {
    const id = (payload.old as { id?: string } | null)?.id;
    if (!id) return;
    cache = cache.filter((update) => update.id !== id);
    reindex();
    emit();
    return;
  }

  if (!isRow(payload.new)) return;
  const update = fromRow(payload.new);
  cache = sorted([...cache.filter((u) => u.id !== update.id), update]);
  reindex();
  emit();
}

bindTable(TABLE, applyRealtime);
