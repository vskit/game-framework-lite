import type { Scope } from "./scope.ts";

export interface Panel<Key> {
  readonly scope: Scope;
  readonly children: Panels<Key>;
  close(): void;
}

/** The host mounts actual controls. Keys are local to each parent. */
export class Panels<Key> {
  #owner: Scope;
  #open = new Map<Key, Panel<Key>>();

  constructor(owner: Scope) {
    this.#owner = owner;
  }

  get size(): number { return this.#open.size; }

  open(key: Key, mount: (panel: Panel<Key>) => void): Panel<Key> {
    if (this.#owner.closed) throw new Error("Panel owner disposed");
    const existing = this.#open.get(key);
    if (existing) return existing;
    const scope = this.#owner.child();
    const panel = { scope, children: new Panels<Key>(scope), close: () => scope.dispose() };
    this.#open.set(key, panel);
    scope.defer(() => this.#open.delete(key));
    try {
      mount(panel);
      return panel;
    } catch (error) {
      scope.dispose();
      throw error;
    }
  }

  close(key: Key): void {
    this.#open.get(key)?.close();
  }
}
