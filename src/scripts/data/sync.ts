import { supabase } from "@/scripts/supabase";
import { loadCenters } from "@/scripts/data/centers";
import { createEmitter } from "@/scripts/data/emitter";
import { reportError } from "@/scripts/data/errors";
import { loadOffers } from "@/scripts/data/offers";
import { loadPets } from "@/scripts/data/pets";
import { loadReports } from "@/scripts/data/reports";
import { loadStats } from "@/scripts/data/stats";
import { loadUpdates } from "@/scripts/data/updates";
import { loadVolunteers } from "@/scripts/data/volunteers";

/**
 * Data freshness: when the database was last read and whether a read is in
 * flight.
 *
 * Realtime does not replay what happened while the socket was down, so a phone
 * that slept twenty minutes returns with a map that *looks* live. This module
 * refutes that: it re-reads every table when the channel reconnects or the tab
 * returns to the foreground, and publishes the state for the header badge.
 */
export type SyncState = {
  lastSyncAt: string | null;
  syncing: boolean;

  failed: boolean;
};

const THROTTLE_MS = 30_000;

let state: SyncState = { lastSyncAt: null, syncing: false, failed: false };
let inFlight = false;

const changes = createEmitter<SyncState>();

function emit(): void {
  changes.emit(state);
}

export function getSync(): SyncState {
  return state;
}

export const onSync = changes.on;

export function markSynced(): void {
  state = {
    lastSyncAt: new Date().toISOString(),
    syncing: false,
    failed: false,
  };
  emit();
}

/**
 * Re-reads every table. `force` skips the throttle — used on reconnect, where the
 * gap may be seconds but events were still missed.
 *
 * Deliberately does not touch `setReportsState("loading")`: the cache is already
 * painted and turning the list into a skeleton every time someone returns to the
 * tab would be worse than the problem. The badge carries the loading state.
 */
export async function resyncAll(
  options: { force?: boolean } = {},
): Promise<void> {
  if (!supabase || inFlight) return;
  if (
    !options.force &&
    state.lastSyncAt &&
    Date.now() - Date.parse(state.lastSyncAt) < THROTTLE_MS
  ) {
    return;
  }

  inFlight = true;
  state = { ...state, syncing: true };
  emit();

  try {
    await Promise.all([
      loadReports(),
      loadUpdates(),
      loadOffers(),
      loadCenters(),
      loadVolunteers(),
      loadPets(),
      loadStats(),
    ]);
    state = {
      lastSyncAt: new Date().toISOString(),
      syncing: false,
      failed: false,
    };
    emit();
  } catch {
    state = { ...state, syncing: false, failed: true };
    emit();
    reportError("No se pudo actualizar. Revisa la conexión.");
  } finally {
    inFlight = false;
  }
}

export function initSync(): void {
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") void resyncAll();
  });
}
