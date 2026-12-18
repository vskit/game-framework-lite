import { seededRandom } from "../../src/index.ts";

export const rounds = 10;
export const ticksPerStar = 72;

export function newGame(seed = 2026) {
  const random = seededRandom(seed);
  const state = { lane: 1, star: 1, tick: 0, caught: 0, dropped: 0, running: false };
  function move(lane: number) {
    if (state.dropped === rounds || !Number.isInteger(lane) || lane < 0 || lane > 2) return;
    state.lane = lane;
    state.running = true;
  }
  function step() {
    if (!state.running || ++state.tick < ticksPerStar) return;
    if (state.lane === state.star) state.caught++;
    state.tick = 0;
    state.dropped++;
    if (state.dropped === rounds) state.running = false;
    else state.star = Math.floor(random() * 3);
  }
  return { state, move, step };
}
