export type Cleanup = () => void;

/** Own synchronous cleanup actions. The returned function releases early. */
export class Scope {
  #closed = false;
  #actions = new Set<Cleanup>();

  get closed(): boolean {
    return this.#closed;
  }

  defer(action: Cleanup): Cleanup {
    if (this.#closed) {
      action();
      return () => {};
    }
    const release = () => {
      if (this.#actions.delete(release)) action();
    };
    this.#actions.add(release);
    return release;
  }

  child(): Scope {
    const child = new Scope();
    const detach = this.defer(() => child.dispose());
    child.defer(detach);
    return child;
  }

  dispose(): void {
    if (this.#closed) return;
    this.#closed = true;
    const errors: unknown[] = [];
    for (const release of [...this.#actions].reverse()) {
      try {
        release();
      } catch (error) {
        errors.push(error);
      }
    }
    if (errors.length) throw new AggregateError(errors, "Scope cleanup failed");
  }
}
