import { seededRandom } from "../../src/index.ts";

export const rounds = 10;
export const ticksPerStar = 72;

/** 只使用逻辑帧与种子，不访问 DOM。相同种子和相同帧上的换道指令会产生相同成绩。 */
export function newGame(seed = 2026) {
  const random = seededRandom(seed);
  // lane 为船所在航道，star 为当前落点（0、1、2）。dropped 统计已结算的星，包含漏接。
  const state = { lane: 1, star: 1, tick: 0, caught: 0, dropped: 0, running: false };
  function move(lane: number) {
    if (state.dropped === rounds || !Number.isInteger(lane) || lane < 0 || lane > 2) return;
    state.lane = lane;
    state.running = true;
  }
  function step() {
    // 初始等待首次输入。每颗星落完才按当时的航道判定，飞行途中可多次换道。
    if (!state.running || ++state.tick < ticksPerStar) return;
    if (state.lane === state.star) state.caught++;
    state.tick = 0;
    state.dropped++;
    if (state.dropped === rounds) state.running = false;
    else state.star = Math.floor(random() * 3);
  }
  return { state, move, step };
}
