/**
 * The «listener Set + unsubscribe function» pattern, written once.
 * Each store uses it for its own events instead of repeating the Set.
 */
export function createEmitter<T>(): {
  emit(value: T): void;
  on(cb: (value: T) => void): () => void;
} {
  const listeners = new Set<(value: T) => void>();
  return {
    emit(value) {
      for (const listener of listeners) listener(value);
    },
    on(cb) {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
  };
}
