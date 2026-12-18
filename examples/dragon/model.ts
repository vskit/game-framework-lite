import { Camera2D, Entities, Game, intersects, seededRandom, type Module, type Vector2 } from "../../src/index.ts";
import { birthY, defaultLevel, FIRST, gateY, STONES, type Level } from "./level.ts";

// World coordinates match the original 800 × 1600 Cocos design, positive Y up.
export const WIDTH = 800, HEIGHT = 1600, HZ = 60;
export const ROWS = defaultLevel.rows.length, RADIUS = 10;
export const ROCK_WIDTH = 40, ROCK_HEIGHT = 36, GATE_HALF = 210;
export type Jump = "left" | "right";
export type Command = Jump | "revive";
export type Failure = "stone" | "bank" | "fall" | "miss";
export interface Fish extends Vector2 { vx: number; vy: number }
export interface Stone extends Vector2 { row: number; index: number }
export interface Climb {
  readonly level: Level;
  fish: Fish;
  camera: Camera2D;
  stones: Entities<Stone>;
  tick: number;
  phase: "ready" | "flying" | "lost" | "won";
  reason?: Failure;
  lastClear?: { tick: number; x: number; y: number };
  passed: number;
  jumps: number;
  revives: number;
}

function populate(stones: Entities<Stone>, seed: number, level: Level) {
  const random = seededRandom(seed);
  let shift = 0;
  for (const [row, fixed] of level.rows.entries()) {
    // Three separated rocks per row; leave space at both banks.
    if (row) shift += (shift > 0 ? -1 : 1) * (100 + Math.floor(random() * 91));
    for (let i = 0; i < STONES; i++) {
      const x = (i - 1) * 216 + Math.round(shift * 0.48 + random() * 90 - 45);
      stones.spawn({ x: fixed?.[i] ?? x, y: FIRST + row * level.gap, row, index: row * STONES + i });
    }
  }
}

// The original body sleeps before each impulse. A tap replaces, not adds, velocity.
export function move(fish: Fish, jump?: Jump) {
  if (jump) {
    fish.vx = jump === "left" ? -312 : 312;
    fish.vy = 936;
  }
  const damping = 1 / (1 + 0.3 / HZ);
  fish.vx *= damping;
  fish.vy = Math.max(-1200, (fish.vy - 5 * 9.8 * 32 / HZ) * damping);
  fish.x += fish.vx / HZ;
  fish.y += fish.vy / HZ;
}

export function hazard(fish: Fish, stones: Entities<Stone>, cameraY: number, level: Level): Failure | undefined {
  if (Math.abs(fish.x) >= WIDTH / 2 - RADIUS) return "bank";
  if (fish.y <= cameraY - HEIGHT / 2 + RADIUS) return "fall";
  if (fish.y >= gateY(level) && Math.abs(fish.x) > GATE_HALF) return "miss";
  let hit = false;
  stones.forEach(({ data }) => {
    if (Math.abs(data.y - fish.y) > ROCK_HEIGHT / 2 + RADIUS) return;
    hit ||= intersects(
      { x: fish.x, y: fish.y, radius: RADIUS },
      { x: data.x - ROCK_WIDTH / 2, y: data.y - ROCK_HEIGHT / 2, width: ROCK_WIDTH, height: ROCK_HEIGHT },
    );
  });
  if (hit) return "stone";
}

function revive(state: Climb) {
  const offset = state.passed * state.level.gap;
  const y = birthY(state.level) + offset;
  Object.assign(state.fish, { x: 0, y, vx: 0, vy: 0 });
  state.camera.follow({ x: 0, y: offset });
  state.phase = "ready";
  state.reason = undefined;
  state.lastClear = undefined;
  state.revives++;
}

export async function createClimb(seed: number, level: Level = defaultLevel) {
  const game = new Game({});
  const gate = gateY(level);
  let state!: Climb;
  let command: Command | undefined;
  const world: Module<{}> = ({ scope }) => {
    const stones = new Entities<Stone>(scope);
    populate(stones, seed, level);
    state = {
      level, stones, camera: new Camera2D(WIDTH, HEIGHT, "up"),
      fish: { x: 0, y: birthY(level), vx: 0, vy: 0 },
      phase: "ready", tick: 0, passed: 0, jumps: 0, revives: 0,
    };
    return [() => () => {
      state.tick++;
      if (command === "revive") return revive(state);
      if (command) {
        state.phase = "flying";
        state.jumps++;
      }
      const { camera, fish } = state;
      move(fish, command);
      const target = Math.min(gate - 160, fish.y);
      if (target > camera.center.y) camera.follow({ x: 0, y: target }, 0.1);
      const reason = hazard(fish, stones, camera.center.y, level);
      if (reason) {
        state.phase = "lost";
        state.reason = reason;
        return;
      }
      // Award only after the collision circle has cleared the entire row.
      const rowY = FIRST + state.passed * level.gap;
      if (state.passed < level.rows.length && fish.y > rowY + ROCK_HEIGHT / 2 + RADIUS) {
        state.passed++;
        state.lastClear = { tick: state.tick, x: fish.x, y: rowY };
      }
      if (fish.y >= gate && state.passed === level.rows.length) state.phase = "won";
    }];
  };
  await game.replace({ modules: [world] });
  return {
    state,
    step(input?: Command): boolean {
      if (state.phase === "won" || (input === "revive") !== (state.phase === "lost")) return false;
      if (state.phase === "ready" && !input) return false;
      command = input;
      game.step(1 / HZ);
      return true;
    },
    dispose: () => game.dispose(),
  };
}

export function summary(state: Climb) {
  const { phase, passed, tick, jumps, revives, fish, camera } = state;
  return { phase, passed, tick, jumps, revives, x: fish.x, y: fish.y, cameraY: camera.center.y };
}
