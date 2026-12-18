import { FixedStep, InputTape, playback, type Replay } from "../../src/index.ts";
import { createVoyage, HZ, type Lane } from "./model.ts";

export async function createPilot(seed: number, replay?: Replay<Lane>) {
  const voyage = await createVoyage(replay?.seed ?? seed);
  const { state } = voyage;
  const timer = new FixedStep(HZ);
  const tape = new InputTape<Lane>(seed);
  const recorded = replay && playback(replay);
  let target: Lane = state.lane;
  let paused = false;
  let started = !!replay;

  function advance() {
    if (state.phase !== "sailing") return;
    if (recorded) {
      const frame = recorded.next();
      if (frame.done) throw new Error("Recording ended before arrival");
      voyage.step(frame.value);
    } else {
      const commands = target === state.lane ? [] : [target];
      tape.record(commands);
      voyage.step(commands);
    }
  }

  return {
    state,
    get started() { return started; },
    get paused() { return paused; },
    get replaying() { return !!recorded; },
    get target() { return target; },
    steer(lane: Lane) {
      if (recorded || paused || state.phase !== "sailing") return;
      started = true;
      target = lane;
    },
    toggle() {
      if (!started) started = true;
      else paused = !paused;
      timer.reset();
    },
    frame(dt: number) {
      if (started && !paused) timer.advance(dt, advance);
    },
    recording: () => replay ?? tape.snapshot(),
    dispose: voyage.dispose,
  };
}
