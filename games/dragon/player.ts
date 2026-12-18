import { saveSlot, type AudioPort, type StoragePort } from "../../src/index.ts";
import { defaultLevel } from "./level.ts";
import { ROWS } from "./model.ts";
import type { session } from "./session.ts";

export type Run = Awaited<ReturnType<typeof session>>;
export const reasons = { bank: "撞上岸壁", fall: "跌入深潭", stone: "撞上岩石", miss: "错过龙门正中" };
export const notes = {
  jump: [660], pass: [784, 988], won: [523, 659, 784, 1047, 1319], lost: [330, 247, 165],
} as const;
export type Cue = keyof typeof notes;
export type View = "ready" | "playing" | "lost" | "won" | "paused" | "replayEnd";

export function viewOf(run: Run): View {
  if (run.paused) return "paused";
  if (run.replaying) return run.finished ? "replayEnd" : "playing";
  return run.state.phase === "flying" ? "playing" : run.state.phase;
}

/** Platform side effects are shared by both hosts, never by headless simulation. */
export function player(storage: StoragePort, audio: AudioPort<Cue>) {
  const classic = defaultLevel.gap === 600 && defaultLevel.gateOffset === 500 &&
    ROWS === 7 && defaultLevel.rows.every(row => row === null);
  const key = classic ? "dragon:v1" : `dragon:v1:${JSON.stringify(defaultLevel)}`;
  const slot = saveSlot(storage, key, raw => {
    if (!raw || typeof raw !== "object" || !("best" in raw) || !("sound" in raw)) return;
    const { best, sound } = raw;
    if (typeof best === "number" && Number.isInteger(best) && best >= 0 && best <= ROWS &&
      typeof sound === "boolean") return { best, sound };
  });
  const profile = slot.load({ best: 0, sound: true });
  return {
    profile,
    toggleSound() {
      profile.sound = !profile.sound;
      slot.save(profile);
      if (profile.sound) { audio.unlock(); audio.play("jump"); }
    },
    step(run: Run) {
      const { phase, passed, jumps } = run.state;
      run.step();
      const state = run.state;
      if (!run.replaying && state.passed > profile.best) {
        profile.best = state.passed;
        slot.save(profile);
      }
      if (!run.replaying && profile.sound) {
        if (phase !== state.phase && (state.phase === "lost" || state.phase === "won")) audio.play(state.phase);
        else if (passed !== state.passed) audio.play("pass");
        else if (jumps !== state.jumps) audio.play("jump");
      }
      return phase !== state.phase || passed !== state.passed;
    },
  };
}
