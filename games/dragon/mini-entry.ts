import type { MiniAPI } from "../../mini/api.ts";
import { mountDragon } from "./mini-game.ts";

// Replaced at build time with exactly one native API: wx or tt.
declare const __MINI__: MiniAPI;
declare function requestAnimationFrame(frame: (ms: number) => void): number;
declare function cancelAnimationFrame(id: number): void;

mountDragon(__MINI__, {
  request: callback => requestAnimationFrame(callback),
  cancel: id => cancelAnimationFrame(id),
});
