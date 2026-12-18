import type { AcceptanceDriver } from "../../scripts/acceptance.ts";
import { createClimb, result, type Direction } from "./model.ts";

export const driver: AcceptanceDriver<Direction> = {
  decode(value) {
    if (value === -1 || value === 0 || value === 1) return value;
    throw new Error("方向必须是 -1、0 或 1");
  },
  async create(seed) {
    const run = createClimb(seed);
    return { advance: run.step, snapshot: () => result(run.state), dispose() {} };
  },
};
