import type { Cleanup, Scope } from "./scope.ts";

/** Time is counted in simulation steps, never wall-clock milliseconds. */
export class Scheduler {
  #tick = 0;
  #tasks = new Set<Cleanup>();

  get tick(): number {
    return this.#tick;
  }

  after(scope: Scope, steps: number, run: Cleanup): Cleanup {
    return this.#schedule(scope, steps, false, run);
  }

  every(scope: Scope, steps: number, run: Cleanup): Cleanup {
    return this.#schedule(scope, steps, true, run);
  }

  #schedule(scope: Scope, steps: number, repeat: boolean, run: Cleanup): Cleanup {
    if (!Number.isSafeInteger(steps) || steps < 1) {
      throw new RangeError("steps must be a positive integer");
    }
    let due = this.#tick + steps;
    const task = () => {
      if (this.#tick < due) return;
      if (repeat) due += steps;
      else cancel();
      run();
    };
    this.#tasks.add(task);
    const cancel = scope.defer(() => this.#tasks.delete(task));
    return cancel;
  }

  step(): void {
    this.#tick++;
    // Set skips cancelled entries. Tasks added during this step are due later.
    for (const task of this.#tasks) task();
  }
}
