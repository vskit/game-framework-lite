import { FixedStep, InputTape, playback, StateMachine, type Replay } from "../../src/index.ts";
import { createVoyage, HZ, type Lane } from "./model.ts";

/** 管理开始、暂停、结束和输入来源。航程只处理逻辑帧，不关心玩家在菜单停留多久。 */
export async function createPilot(seed: number, replay?: Replay<Lane>) {
  const voyage = await createVoyage(replay?.seed ?? seed);
  const { state } = voyage;
  const timer = new FixedStep(HZ);
  const tape = new InputTape<Lane>(seed);
  const recorded = replay && playback(replay);
  let target: Lane = state.lane;
  const mode = new StateMachine<"ready" | "playing" | "paused" | "ended", "start" | "toggle" | "finish">(
    replay ? "playing" : "ready", {
      ready: { start: "playing", toggle: "playing" },
      playing: { toggle: "paused", finish: "ended" },
      paused: { toggle: "playing" },
      ended: {},
    },
  );

  function advance() {
    if (mode.state !== "playing") return;
    if (recorded) {
      const frame = recorded.next();
      if (frame.done) throw new Error("Recording ended before arrival");
      voyage.step(frame.value);
    } else {
      // 两帧之间可能有多次换道，只记录本帧最终目标；没有变化也记录空帧以保持时间轴。
      const commands = target === state.lane ? [] : [target];
      tape.record(commands);
      voyage.step(commands);
    }
    if (state.phase !== "sailing") mode.send("finish");
  }

  return {
    state,
    get started() { return mode.state !== "ready"; },
    get paused() { return mode.state === "paused"; },
    get replaying() { return !!recorded; },
    get target() { return target; },
    steer(lane: Lane) {
      if (recorded || mode.state === "paused" || mode.state === "ended") return;
      mode.send("start");
      target = lane;
    },
    toggle() {
      // 切换暂停时丢弃不足一帧的余量，不让恢复后的第一条指令提前执行。
      if (mode.send("toggle")) timer.reset();
    },
    frame(dt: number) {
      if (mode.state === "playing") timer.advance(dt, advance);
    },
    recording: () => replay ?? tape.snapshot(),
    dispose: voyage.dispose,
  };
}
