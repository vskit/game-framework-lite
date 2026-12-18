import type { AcceptanceDriver } from "../../scripts/acceptance.ts";
import { createClimb, summary, type Command } from "./model.ts";

/** 直接使用正式关卡和碰撞判定，不依赖浏览器，也不让示范路径搜索器替验收修正输入。 */
export const driver: AcceptanceDriver<Command> = {
  decode(value) {
    if (value === "left" || value === "right" || value === "revive") return value;
    throw new Error("只接受 left、right 或 revive");
  },
  async create(seed) {
    const game = await createClimb(seed);
    return {
      advance(inputs) {
        if (inputs.length > 1) throw new Error("同一帧只允许一条指令");
        if (!game.step(inputs[0])) throw new Error(`当前阶段 ${game.state.phase} 不接受此帧`);
      },
      snapshot: () => ({ ...summary(game.state), reason: game.state.reason ?? null }),
      dispose: game.dispose,
    };
  },
};
