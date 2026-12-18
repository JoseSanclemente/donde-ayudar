import { getSync, onSync, type SyncState } from "@/scripts/data/sync";
import { $ } from "@/scripts/ui/dom";
import { relativeTimeExact } from "@/scripts/ui/time";

/**
 * Freshness badge, beside the title.
 *
 * An emergency map that went stale without saying so is worse than one that says
 * it could not update. Here you see when the last read was and whether one is in
 * flight.
 *
 * Classes are written literal: Tailwind's scanner reads this file as plain text
 * and an interpolated class name never compiles.
 */

const DOT = {
  ok: "h-1.5 w-1.5 rounded-full bg-emerald-500",
  syncing: "h-1.5 w-1.5 animate-pulse rounded-full bg-sky-500",
  failed: "h-1.5 w-1.5 rounded-full bg-red-500",
};

const BADGE =
  "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium";

const TONE = {
  ok: `${BADGE} bg-slate-100 text-slate-600`,
  syncing: `${BADGE} bg-sky-50 text-sky-700`,
  failed: `${BADGE} bg-red-50 text-red-700`,
};

export function initSyncBadge(): void {
  const badge = $<HTMLSpanElement>("sync-badge");
  const dot = $<HTMLSpanElement>("sync-dot");
  const label = $<HTMLSpanElement>("sync-label");

  const STEP_MS = 15_000;
  let timer: number | undefined;

  function stopTicking(): void {
    if (timer !== undefined) clearTimeout(timer);
    timer = undefined;
  }

  function tick(iso: string): void {
    label.textContent = `Actualizado ${relativeTimeExact(iso)}`;
    const age = Date.now() - Date.parse(iso);

    timer = window.setTimeout(
      () => tick(iso),
      age < 60_000 ? STEP_MS - (age % STEP_MS) : 60_000,
    );
  }

  function render(state: SyncState): void {
    stopTicking();

    if (state.syncing) {
      badge.className = TONE.syncing;
      dot.className = DOT.syncing;
      label.textContent = "Actualizando…";
      return;
    }

    if (state.failed) {
      badge.className = TONE.failed;
      dot.className = DOT.failed;
      label.textContent = "Sin conexión";

      badge.title = state.lastSyncAt
        ? `Última actualización: ${new Date(state.lastSyncAt).toLocaleTimeString("es-CO")}`
        : "Todavía no se pudo cargar";
      return;
    }

    badge.className = TONE.ok;
    dot.className = DOT.ok;
    badge.removeAttribute("title");
    if (!state.lastSyncAt) {
      label.textContent = "Cargando…";
      return;
    }
    tick(state.lastSyncAt);
  }

  onSync(render);
  render(getSync());
}
