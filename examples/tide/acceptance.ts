import type { AcceptanceDriver } from "../../scripts/acceptance.ts";
import { createVoyage, result, type Lane } from "./model.ts";

/** 沿用正式的换道处理和结算摘要，避免在验收工具里复制航程规则。 */
export const driver: AcceptanceDriver<Lane> = {
  decode(value) {
    if (value === 0 || value === 1 || value === 2) return value;
    throw new Error("航道必须是 0、1 或 2");
  },
  async create(seed) {
    const voyage = await createVoyage(seed);
    return {
      advance: voyage.step,
      snapshot: () => result(voyage.state),
      dispose: voyage.dispose,
    };
  },
};
