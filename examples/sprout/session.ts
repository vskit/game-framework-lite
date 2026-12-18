import { FixedStep, InputTape, playback, type Replay } from "../../src/index.ts";
import { createClimb, HZ, result, type Direction } from "./model.ts";

/** 方向持续到下一次改变，只录制变化。等待、暂停及恢复前的时间都不写入录像。 */
export function createSession(seed: number, replay?: Replay<Direction>) {
  const run = createClimb(replay?.seed ?? seed);
  const { state } = run;
  const clock = new FixedStep(HZ);
  const tape = new InputTape<Direction>(seed);
  const frames = replay && playback(replay);
  let direction: Direction = 0;
  let paused = false;
  const done = () => state.over || state.tick === replay?.ticks;
  function tick() {
    if (done()) return;
    if (frames) {
      const frame = frames.next();
      if (!frame.done) run.step(frame.value);
    } else {
      const commands = direction === state.direction ? [] : [direction];
      tape.record(commands);
      run.step(commands);
    }
  }
  return {
    state, done, replaying: !!replay,
    steer(value: Direction) { if (!paused && !frames) direction = value; },
    pause(value: boolean) {
      paused = value;
      direction = 0;
      clock.reset();
    },
    frame(seconds: number) { if (!paused && !done()) clock.advance(seconds, tick); },
    recording: () => replay ?? tape.snapshot(),
  };
}

/** 无画面演示和基准共用。只给出和玩家相同的左右指令，不改坐标、不代替碰撞检测。 */
export function demonstration(seed: number, jumps = 24) {
  const session = createSession(seed);
  const { state } = session;
  while (state.landed < jumps && !state.over && state.tick < jumps * HZ) {
    const distance = state.islands[1]!.x - state.x;
    session.steer(Math.abs(distance) <= 2.5 ? 0 : distance > 0 ? 1 : -1);
    session.frame(1 / HZ);
  }
  if (state.landed !== jumps) throw new Error(`未能完成 ${jumps} 跳：${seed}`);
  return { tape: session.recording(), expected: result(state) };
}
