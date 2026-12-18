import { ARCHIVE } from "@/consts";
import { MISSING_ENV_MESSAGE, supabase } from "@/scripts/supabase";
import { loadCenters } from "@/scripts/data/centers";
import { onReconnect, startLive } from "@/scripts/data/live";
import { loadOffers } from "@/scripts/data/offers";
import { loadPets } from "@/scripts/data/pets";
import {
  loadReports,
  setReportsState,
  startRetireSweep,
} from "@/scripts/data/reports";
import { ensureSession, restoreSession } from "@/scripts/data/session";
import { loadStats } from "@/scripts/data/stats";
import { initSync, markSynced, resyncAll } from "@/scripts/data/sync";
import { loadUpdates } from "@/scripts/data/updates";
import { loadVolunteers } from "@/scripts/data/volunteers";

/**
 * Anonymous session, initial load and realtime. Runs once, at boot: the channel
 * opens after every store has registered its table, and the queries do not wait
 * for the session, only for restoring an existing one.
 */
export async function initData(): Promise<void> {
  if (!supabase) {
    setReportsState("error", MISSING_ENV_MESSAGE);
    return;
  }
  setReportsState("loading");
  try {
    if (!ARCHIVE) await restoreSession();

    const reports = loadReports();
    const others = Promise.allSettled([
      loadUpdates(),
      loadCenters(),
      loadStats(),
      ...(ARCHIVE ? [] : [loadOffers(), loadVolunteers(), loadPets()]),
    ]);

    const session = ARCHIVE ? null : ensureSession();
    const [, settled] = await Promise.all([reports, others, session]);
    for (const result of settled)
      if (result.status === "rejected") console.error(result.reason);
    markSynced();

    if (!ARCHIVE) {
      onReconnect(() => void resyncAll({ force: true }));
      startLive();
      initSync();
      startRetireSweep();
    }
    setReportsState("ready");
  } catch {
    setReportsState(
      "error",
      "No se pudieron cargar los reportes. Revisa la conexión.",
    );
  }
}
