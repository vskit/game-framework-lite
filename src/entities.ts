import type { Scope } from "./scope.ts";

export interface Entity<T> {
  readonly id: number;
  readonly data: T;
  readonly scope: Scope;
  remove(): void;
}

/** World-local IDs are never reused. A stale handle cannot remove a new entity. */
export class Entities<T> {
  #owner: Scope;
  #next = 1;
  #entries = new Map<number, Entity<T>>();

  constructor(owner: Scope) {
    this.#owner = owner;
  }

  get size(): number { return this.#entries.size; }
  get(id: number): Entity<T> | undefined { return this.#entries.get(id); }

  spawn(data: T): Entity<T> {
    if (this.#owner.closed) throw new Error("Entity owner disposed");
    const id = this.#next++;
    const scope = this.#owner.child();
    const entity = { id, data, scope, remove: () => scope.dispose() };
    this.#entries.set(id, entity);
    scope.defer(() => this.#entries.delete(id));
    return entity;
  }

  /** Removed entries are skipped. New entries join the next pass. */
  forEach(visit: (entity: Entity<T>) => void): void {
    const end = this.#next;
    for (const entity of this.#entries.values()) {
      if (entity.id >= end) break;
      if (!entity.scope.closed) visit(entity);
    }
  }
}
