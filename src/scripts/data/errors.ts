import { createEmitter } from "@/scripts/data/emitter";

const errors = createEmitter<string>();

export const reportError = errors.emit;

export const onError = errors.on;

/**
 * `22023` is raised by our own functions and triggers: the messages are already in
 * Spanish, short and leak nothing. Showing them as-is is the difference between
 * «wait a minute» and a «could not save» that invites retrying in a loop. Any other
 * code is Postgres noise and maps to the generic message.
 */
export function errorMessage(
  error: { code?: string; message?: string } | null,
  fallback: string,
): string {
  if (error?.code === "22023" && error.message) return error.message;
  return fallback;
}
