import { clamp, seededRandom } from "../../src/index.ts";

export const WIDTH = 400, HEIGHT = 680, BASE = 520, HZ = 60;
export const SLOTS = 10;
export type Direction = -1 | 0 | 1;
export interface Island { id: number; x: number; y: number }

// 世界坐标以出生岛为零点，向上为正。x 是角色中心，y 是脚底而不是图片中心。
export function createClimb(seed: number) {
  const random = seededRandom(seed);
  const islands: Island[] = [{ id: 0, x: WIDTH / 2, y: 0 }];
  const state = {
    tick: 0, x: WIDTH / 2, y: 0, vy: 11.25, direction: 0 as Direction,
    camera: 0, peak: 0, landed: 0, stars: 0, launch: 0, over: false, islands,
  };

  function extend() {
    const last = islands[islands.length - 1]!;
    const id = last.id + 1;
    // 前两跳固定，便于熟悉操作。之后增大跨度；最大横移 156，仍小于一跳的可控距离。
    const delta = 84 + Math.floor(random() * Math.min(73, 25 + id * 2));
    const sign = random() < 0.5 ? 1 : -1;
    const candidate = last.x + sign * delta;
    const x = candidate < 56 || candidate > WIDTH - 56 ? last.x - sign * delta : candidate;
    islands.push({
      id, x: id === 1 ? 308 : id === 2 ? 184 : clamp(x, 56, WIDTH - 56),
      y: last.y + (id <= 2 ? 92 : 88 + Math.floor(random() * 26)),
    });
  }
  while (islands.length < SLOTS) extend();

  function step(inputs: readonly Direction[]) {
    if (state.over) return;
    for (const input of inputs) state.direction = input;
    state.tick++;
    state.x = (state.x + state.direction * 5 + WIDTH) % WIDTH;
    const previous = state.y;
    state.vy -= 0.375;
    state.y += state.vy;
    state.peak = Math.max(state.peak, state.y);
    state.camera = Math.max(0, state.peak - 205);

    // 一跳最高 163.125，低于两层的最小间距。起跳岛会散开，因此只有下一层可落脚。
    // 检查脚底是否在下降时穿过平台顶面，避免跨帧穿透或上升时被挡住。
    const next = islands[1]!;
    if (previous >= next.y && state.y <= next.y && state.vy < 0 && Math.abs(state.x - next.x) <= 51) {
      state.y = next.y;
      state.vy = 11.25;
      state.landed++;
      if (Math.abs(state.x - next.x) <= 20) state.stars++;
      state.launch = state.tick;
      islands.shift();
      extend();
    }
    if (BASE + state.camera - state.y > HEIGHT + 54) state.over = true;
  }
  return { state, step };
}

export type Climb = ReturnType<typeof createClimb>["state"];
export function result(state: Climb) {
  return {
    ticks: state.tick, height: Math.floor(state.peak / 10), islands: state.landed,
    stars: state.stars, over: state.over, x: state.x,
  };
}
