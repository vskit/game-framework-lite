import { InputTape, playback, type Replay } from "../../src/index.ts";
import { createClimb, type Command } from "./model.ts";
import { defaultLevel } from "./level.ts";

/**
 * 把实玩和回放接到同一个逻辑入口。暂停和等待点按不消耗录像帧。
 * 实玩失败后可以复活；录像可能还含复活指令，因此回放只按录像总帧数判断结束。
 */
export async function session(seed: number, replay?: Replay<Command>, level = defaultLevel) {
  const game = await createClimb(replay?.seed ?? seed, level);
  const recording = new InputTape<Command>(seed);
  const reader = replay && playback(replay);
  const { state } = game;
  let pending: Command | undefined;
  let paused = false;
  let closed = false;
  const finished = () => replay ? state.tick >= replay.ticks : state.phase === "lost" || state.phase === "won";
  return {
    state,
    seed: replay?.seed ?? seed,
    replaying: !!reader,
    get finished() { return finished(); },
    get paused() { return paused; },
    pause(value: boolean) {
      if (closed || finished() || (!reader && state.phase === "ready")) return;
      paused = value;
      pending = undefined;
    },
    input(command: Command) {
      if (closed || reader || paused || state.phase === "won") return;
      // 每个逻辑帧只消费最后一条合法指令。失败时只接受复活，其余阶段只接受跳跃。
      if ((command === "revive") === (state.phase === "lost")) pending = command;
    },
    step() {
      if (closed || paused || (finished() && pending !== "revive")) return;
      const input = reader ? reader.next().value?.[0] : pending;
      pending = undefined;
      // 飞行中没有点按仍要记空帧，否则下一次跳跃会在回放时提前。
      if (game.step(input) && !reader) recording.record(input ? [input] : []);
    },
    tape: () => replay ?? recording.snapshot(),
    dispose() { closed = true; game.dispose(); },
  };
}
