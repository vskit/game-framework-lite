import { standaloneConfig } from "game-framework-lite/vite";
import config from "./game.json" with { type: "json" };

// npm run dev / build / preview 均可通过 -- --mode pixi 临时覆盖默认渲染器。
export default env => standaloneConfig(env, config.renderer);
