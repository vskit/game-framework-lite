import { playback, type Replay } from "./simulation.ts";

/** Validate external recordings before allocating a world. Inputs are decoded,
 * not cast. The per-tick input policy belongs to the game. */
export function parseReplay<I>(raw: unknown, decode: (value: unknown) => I, limit = 100_000): Replay<I> {
  if (!raw || typeof raw !== "object") throw new TypeError("Expected replay");
  const { seed, ticks, commands } = raw as Record<string, unknown>;
  if (typeof seed !== "number" || !Number.isSafeInteger(seed)) throw new RangeError("Invalid seed");
  if (!Number.isSafeInteger(limit) || limit < 1 || typeof ticks !== "number" ||
    !Number.isSafeInteger(ticks) || ticks < 0 || ticks > limit) throw new RangeError("Invalid replay ticks");
  if (!Array.isArray(commands) || commands.length > limit) throw new RangeError("Invalid commands");
  let previous = -1;
  const entries = Array.from(commands, (entry: unknown, index) => {
    if (!entry || typeof entry !== "object" || !("tick" in entry) || !("input" in entry)) {
      throw new TypeError(`Invalid command ${index}`);
    }
    const { tick, input } = entry;
    if (typeof tick !== "number" || !Number.isSafeInteger(tick) || tick < 0 || tick < previous || tick >= ticks) {
      throw new RangeError(`Invalid command tick at ${index}`);
    }
    previous = tick;
    return Object.freeze({ tick, input: decode(input) });
  });
  return Object.freeze({ seed, ticks, commands: Object.freeze(entries) });
}

export interface ReplayWorld<I, S> {
  readonly state: S;
  advance(inputs: readonly I[]): void;
  dispose(): void;
}

/** A position is the number of completed ticks. Forward seeks reuse the current
 * world, backward seeks rebuild it without serializing engine objects. */
export async function replayCursor<I, S>(
  tape: Replay<I>, create: (seed: number) => Promise<ReplayWorld<I, S>>,
) {
  let world = await create(tape.seed);
  let frames = playback(tape);
  let position = 0;
  let busy = false;
  let closed = false;

  function dispose() {
    if (closed) return;
    closed = true;
    world.dispose();
  }

  async function seek(target: number) {
    if (closed || busy) throw new Error(closed ? "Cursor disposed" : "Seek in progress");
    if (!Number.isSafeInteger(target) || target < 0 || target > tape.ticks) throw new RangeError("Invalid seek position");
    busy = true;
    try {
      if (target < position) {
        const next = await create(tape.seed);
        if (closed) {
          next.dispose();
          throw new Error("Cursor disposed");
        }
        const old = world;
        world = next;
        old.dispose();
        frames = playback(tape);
        position = 0;
      }
      while (position < target) {
        const frame = frames.next();
        if (frame.done) throw new Error("Unexpected end of replay");
        world.advance(frame.value);
        position++;
      }
      return world.state;
    } catch (error) {
      // A failed advance may already have mutated state or consumed a frame.
      dispose();
      throw error;
    } finally {
      busy = false;
    }
  }

  return {
    get position() { return position; },
    get state() { return world.state; },
    seek,
    step: () => seek(position + 1),
    dispose,
  };
}
