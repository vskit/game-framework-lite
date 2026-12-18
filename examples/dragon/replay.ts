import { InputTape, type Replay } from "../../src/index.ts";
import { createClimb, hazard, move, type Command, type Jump } from "./model.ts";
import { defaultLevel, gateY, type Level } from "./level.ts";

/** Find a demonstration route using only legal taps. Each burst resets velocity,
 * so after N bursts the endpoint depends only on the net left/right count. */
export async function demonstration(seed: number, level: Level = defaultLevel): Promise<Replay<Command>> {
  const game = await createClimb(seed, level);
  const gate = gateY(level);
  const { stones, fish } = game.state;
  const path: (Jump | undefined)[] = [];
  const blocked = new Set<string>();
  function search(x: number, y: number, lane: number): boolean {
    const key = `${path.length}:${lane}`;
    if (blocked.has(key)) return false;
    const choices: Jump[] = x > 0 ? ["left", "right"] : ["right", "left"];
    for (const direction of choices) {
      const start = path.length;
      const probe = { x, y, vx: 0, vy: 0 };
      for (let i = 0; i < 14; i++) {
        const tap = i === 0 ? direction : undefined;
        move(probe, tap);
        if (hazard(probe, stones, y, level)) break;
        path.push(tap);
        if (probe.y >= gate) return true;
        if (i === 13 && search(probe.x, probe.y, lane + (direction === "right" ? 1 : -1))) return true;
      }
      path.length = start;
    }
    blocked.add(key);
    return false;
  }
  try {
    if (!search(fish.x, fish.y, 0)) throw new Error(`No demonstration route: ${seed}`);
    const tape = new InputTape<Command>(seed);
    for (const input of path) tape.record(input ? [input] : []);
    return tape.snapshot();
  } finally {
    game.dispose();
  }
}
