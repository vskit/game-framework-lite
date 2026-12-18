import type { AcceptanceDriver } from "../../scripts/acceptance.ts";
import { newGame } from "./model.ts";

// 只连接真实玩法的输入和可观察状态。此文件仅供 Node 验收使用，不从 main.ts 导入。
export const driver: AcceptanceDriver<number> = {
  decode(value) {
    if (value === 0 || value === 1 || value === 2) return value;
    throw new Error("航道必须是 0、1 或 2");
  },
  async create(seed) {
    const game = newGame(seed);
    return {
      advance(inputs) {
        for (const lane of inputs) game.move(lane);
        game.step();
      },
      snapshot: () => game.state,
      dispose() { /* 该模型只有普通数据，不持有平台资源。 */ },
    };
  },
};
