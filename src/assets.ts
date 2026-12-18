import type { Cleanup, Scope } from "./scope.ts";

interface Entry<T> {
  refs: number;
  ready: Promise<T>;
  free?: Cleanup;
}

/** A key identifies one asset inside a manager. Owners lease it until scope exit. */
export class AssetManager<Key, T> {
  #entries = new Map<Key, Entry<T>>();
  #load: (key: Key) => T | Promise<T>;
  #destroy: (value: T) => void;

  constructor(load: (key: Key) => T | Promise<T>, destroy: (value: T) => void) {
    this.#load = load;
    this.#destroy = destroy;
  }

  get size(): number { return this.#entries.size; }

  /** One lease per distinct key. Failure rolls back this group, never other owners. */
  async acquireGroup(scope: Scope, keys: Iterable<Key>,
    progress?: (loaded: number, total: number, key: Key) => void): Promise<ReadonlyMap<Key, T>> {
    const unique = [...new Set(keys)];
    if (scope.closed) throw new Error("Asset owner disposed");
    if (!unique.length) return new Map();
    const group = scope.child();
    let loaded = 0;
    let settled = false;
    let detach!: Cleanup;
    const cancelled = new Promise<never>((_, reject) => {
      detach = group.defer(() => {
        if (!settled) reject(new Error("Asset owner disposed"));
      });
    });
    try {
      const tasks = unique.map(async key => {
        const value = await this.acquire(group, key);
        if (!group.closed) progress?.(++loaded, unique.length, key);
        return [key, value] as const;
      });
      const entries = await Promise.race([Promise.all(tasks), cancelled]);
      if (group.closed) throw new Error("Asset owner disposed");
      return new Map(entries);
    } catch (error) {
      try { group.dispose(); } catch (cleanup) {
        throw new AggregateError([error, cleanup], "Asset group load and cleanup failed");
      }
      throw error;
    } finally {
      settled = true;
      detach();
    }
  }

  #create(key: Key): Entry<T> {
    const entry: Entry<T> = {
      refs: 0,
      ready: Promise.resolve().then(() => this.#load(key)).then(value => {
        if (entry.refs === 0) this.#destroy(value);
        else entry.free = () => this.#destroy(value);
        return value;
      }, error => {
        if (this.#entries.get(key) === entry) this.#entries.delete(key);
        throw error;
      }),
    };
    this.#entries.set(key, entry);
    return entry;
  }

  async acquire(scope: Scope, key: Key): Promise<T> {
    if (scope.closed) throw new Error("Asset owner disposed");
    const entry = this.#entries.get(key) ?? this.#create(key);
    entry.refs++;
    const release = scope.defer(() => {
      if (--entry.refs !== 0) return;
      if (this.#entries.get(key) === entry) this.#entries.delete(key);
      entry.free?.();
    });
    try {
      const asset = await entry.ready;
      if (scope.closed) throw new Error("Asset owner disposed");
      return asset;
    } catch (error) {
      release();
      throw error;
    }
  }
}
