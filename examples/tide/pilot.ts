import { FixedStep, InputTape, playback, StateMachine, type Replay } from "../../src/index.ts";
import { createVoyage, HZ, type Lane } from "./model.ts";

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
      if (mode.send("toggle")) timer.reset();
    },
    frame(dt: number) {
      if (mode.state === "playing") timer.advance(dt, advance);
    },
    recording: () => replay ?? tape.snapshot(),
    dispose: voyage.dispose,
  };
}
