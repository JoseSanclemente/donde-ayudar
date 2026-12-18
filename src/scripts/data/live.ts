import { supabase } from "@/scripts/supabase";

export type RealtimePayload = {
  eventType: string;
  new: unknown;
  old: unknown;
};

type Binding = { table: string; handler: (payload: RealtimePayload) => void };

const bindings: Binding[] = [];
const reconnects: Array<() => void> = [];
let started = false;
let wasSubscribed = false;

/**
 * Registers a table on the shared channel. Opens nothing, only records it. Each
 * store calls this on load and `startLive()` runs once at boot.
 */
export function bindTable(
  table: string,
  handler: (payload: RealtimePayload) => void,
): void {
  bindings.push({ table, handler });
}

/**
 * Fires when the channel comes back after dropping. Imports nothing from `data/`:
 * the stores import this module, so calling them from here would be a cycle. Boot
 * wires this signal to the re-read.
 */
export function onReconnect(cb: () => void): void {
  reconnects.push(cb);
}

/**
 * One channel for all tables. What counts against Supabase's connection limit is
 * the channel, not how many `postgres_changes` it carries: three channels per
 * visitor would triple the joins for nothing.
 */
export function startLive(): void {
  if (!supabase || started) return;
  started = true;
  let channel = supabase.channel("publico");
  for (const { table, handler } of bindings) {
    channel = channel.on(
      "postgres_changes",
      { event: "*", schema: "public", table },
      handler as never,
    );
  }
  channel.subscribe((status) => {
    if (status !== "SUBSCRIBED") return;

    if (wasSubscribed) for (const cb of reconnects) cb();
    wasSubscribed = true;
  });
}
