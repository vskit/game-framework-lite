import type { Update } from "./game.ts";

/** Converts host frame durations into bounded fixed steps. Replay skips this clock. */
export class FixedStep {
  readonly hz: number;
  readonly maxSteps: number;
  #fraction = 0;

  constructor(hz = 60, maxSteps = 8) {
    if (![hz, maxSteps].every(n => Number.isSafeInteger(n) && n > 0)) {
      throw new RangeError("hz and maxSteps must be positive integers");
    }
    this.hz = hz;
    this.maxSteps = maxSteps;
  }

  advance(seconds: number, step: Update): number {
    if (!Number.isFinite(seconds) || seconds < 0) throw new RangeError("Invalid duration");
    const ticks = this.#fraction + Math.min(seconds * this.hz, this.maxSteps);
    const count = Math.floor(ticks + 1e-10);
    this.#fraction = Math.max(0, ticks - count);
    for (let i = 0; i < count; i++) step(1 / this.hz);
    return count;
  }

  reset(): void {
    this.#fraction = 0;
  }
}

/** Mulberry32. Only for reproducible gameplay, not for security. */
export function seededRandom(seed: number): () => number {
  if (!Number.isSafeInteger(seed)) throw new RangeError("Invalid seed");
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let n = Math.imul(state ^ (state >>> 15), state | 1);
    n ^= n + Math.imul(n ^ (n >>> 7), n | 61);
    return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
  };
}

export interface Replay<Input> {
  readonly seed: number;
  readonly ticks: number;
  readonly commands: readonly { readonly tick: number; readonly input: Input }[];
}

/** One call per logical tick, starting at zero. Inputs must be immutable. */
export class InputTape<Input> {
  #seed: number;
  #tick = 0;
  #commands: { tick: number; input: Input }[] = [];

  constructor(seed: number) {
    this.#seed = seed;
  }

  record(inputs: readonly Input[]): void {
    for (const input of inputs) this.#commands.push({ tick: this.#tick, input });
    this.#tick++;
  }

  snapshot(): Replay<Input> {
    return { seed: this.#seed, ticks: this.#tick, commands: this.#commands.slice() };
  }
}

/** Replays empty ticks too; preserves ordering of simultaneous commands. */
export function* playback<Input>(tape: Replay<Input>): Generator<readonly Input[]> {
  if (!Number.isSafeInteger(tape.ticks) || tape.ticks < 0) throw new RangeError("Invalid duration");
  let previous = -1;
  for (const { tick } of tape.commands) {
    if (!Number.isSafeInteger(tick) || tick < 0 || tick < previous || tick >= tape.ticks) {
      throw new RangeError("Invalid command tick");
    }
    previous = tick;
  }
  let index = 0;
  for (let tick = 0; tick < tape.ticks; tick++) {
    const inputs: Input[] = [];
    while (tape.commands[index]?.tick === tick) inputs.push(tape.commands[index++]!.input);
    yield inputs;
  }
}
