export interface StoragePort {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface AudioPort<Cue> {
  unlock(): void;
  play(cue: Cue): void;
  dispose(): void;
}

/** Version the key or migrate in decode. Corruption and quota errors are non-fatal. */
export function saveSlot<T>(store: StoragePort, key: string, decode: (raw: unknown) => T | undefined) {
  return {
    load(fallback: T): T {
      try {
        const raw = store.getItem(key);
        return raw === null ? fallback : decode(JSON.parse(raw)) ?? fallback;
      } catch {
        return fallback;
      }
    },
    save(value: T): boolean {
      try {
        const raw = JSON.stringify(value);
        if (raw === undefined) return false;
        store.setItem(key, raw);
        return true;
      } catch {
        return false;
      }
    },
  };
}
