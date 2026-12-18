export interface PoolOptions<T> {
  /** Limit idle objects, not simultaneous borrowers. */
  capacity: number;
  create(): T;
  reset?(item: T): void;
  destroy?(item: T): void;
}

export class Pool<T extends object> {
  #idle: T[] = [];
  #active = new Set<T>();
  #closed = false;
  #options: PoolOptions<T>;

  constructor(options: PoolOptions<T>) {
    if (!Number.isSafeInteger(options.capacity) || options.capacity < 0) {
      throw new RangeError("Invalid pool capacity");
    }
    this.#options = options;
  }

  get active(): number { return this.#active.size; }
  get idle(): number { return this.#idle.length; }

  acquire(): T {
    if (this.#closed) throw new Error("Pool disposed");
    const item = this.#idle.pop() ?? this.#options.create();
    if (this.#active.has(item)) throw new Error("Factory returned an active object");
    this.#active.add(item);
    return item;
  }

  release(item: T): boolean {
    if (!this.#active.delete(item)) return false;
    if (this.#idle.length >= this.#options.capacity) {
      this.#options.destroy?.(item);
    } else {
      try {
        this.#options.reset?.(item);
      } catch (error) {
        this.#options.destroy?.(item);
        throw error;
      }
      if (this.#closed) this.#options.destroy?.(item);
      else this.#idle.push(item);
    }
    return true;
  }

  /** The owner invalidates outstanding loans when disposing the pool. */
  dispose(): void {
    if (this.#closed) return;
    this.#closed = true;
    const all = [...this.#active, ...this.#idle];
    this.#active.clear();
    this.#idle.length = 0;
    const errors: unknown[] = [];
    for (const item of all) {
      try { this.#options.destroy?.(item); }
      catch (error) { errors.push(error); }
    }
    if (errors.length) throw new AggregateError(errors, "Pool cleanup failed");
  }
}
