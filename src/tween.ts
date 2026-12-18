import { lerp } from "./math.ts";
import type { Scheduler } from "./scheduler.ts";
import type { Cleanup, Scope } from "./scope.ts";

export interface Tween {
  from: number;
  to: number;
  steps: number;
  write(value: number): void;
  ease?(t: number): number;
  complete?(): void;
}

/** Writes the initial value immediately; manual cancellation never calls complete. */
export function tween(clock: Scheduler, scope: Scope, options: Tween): Cleanup {
  const { from, to, steps, ease, write, complete } = options;
  if (!Number.isSafeInteger(steps) || steps <= 0) throw new RangeError("Invalid tween duration");
  if (scope.closed) return () => {};
  write(from);
  let elapsed = 0;
  const cancel = clock.every(scope, 1, () => {
    try {
      if (++elapsed === steps) {
        cancel();
        write(to);
        if (!scope.closed) complete?.();
      } else {
        const t = elapsed / steps;
        write(lerp(from, to, ease ? ease(t) : t));
      }
    } catch (error) {
      cancel();
      throw error;
    }
  });
  return cancel;
}
