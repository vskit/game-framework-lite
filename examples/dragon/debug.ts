import { parseReplay, replayCursor, type Replay } from "../../src/index.ts";
import { gateY, parseLevel, type Level } from "./level.ts";
import { createClimb, summary, type Climb, type Command } from "./model.ts";

// Bump when simulation or seeded generation semantics change, not for visual changes.
const format = "dragon/1";

export function recording(level: Level, tape: Replay<Command>) {
  return { format, level, tape };
}

function parse(raw: unknown) {
  if (!raw || typeof raw !== "object" || !("format" in raw) || raw.format !== format ||
    !("level" in raw) || !("tape" in raw)) throw new Error(`Expected ${format} recording`);
  const level = parseLevel(raw.level);
  const tape = parseReplay<Command>(raw.tape, value => {
    if (value === "left" || value === "right" || value === "revive") return value;
    throw new Error(`Invalid dragon input: ${String(value)}`);
  });
  for (let i = 1; i < tape.commands.length; i++) {
    if (tape.commands[i]!.tick === tape.commands[i - 1]!.tick) throw new Error("Duplicate command tick");
  }
  return recording(level, tape);
}

/** Only JSON values cross the debug boundary. No live entity references. */
export function snapshot(state: Climb) {
  const stones: { x: number; y: number; row: number; index: number }[] = [];
  state.stones.forEach(({ data }) => stones.push({ ...data }));
  return {
    ...summary(state), reason: state.reason ?? null,
    fish: { ...state.fish }, screen: state.camera.project(state.fish),
    gate: gateY(state.level), stones,
  };
}

export type Request = { op: "inspect" | "step" } | { op: "seek"; tick: number };

export async function openRecording(raw: unknown) {
  const file = parse(raw);
  const { tape, level } = file;
  const cursor = await replayCursor(tape, async seed => {
    const game = await createClimb(seed, level);
    return {
      state: game.state,
      advance(inputs: readonly Command[]) {
        if (!game.step(inputs[0])) {
          throw new Error(`Rejected input at tick ${game.state.tick} (${game.state.phase})`);
        }
      },
      dispose: game.dispose,
    };
  });
  // Validate the entire recording before exposing even the first frame.
  await cursor.seek(tape.ticks);
  await cursor.seek(0);
  return {
    file,
    get state() { return cursor.state; },
    async request(message: Request) {
      switch (message.op) {
        case "step": await cursor.step(); break;
        case "seek": await cursor.seek(message.tick); break;
        case "inspect": break;
        default: throw new Error("Unknown debug operation");
      }
      return snapshot(cursor.state);
    },
    dispose: cursor.dispose,
  };
}
