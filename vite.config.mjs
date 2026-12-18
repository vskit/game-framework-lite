import { defineConfig } from "vite";
import { webConfig } from "./scripts/projects.mjs";

export default defineConfig(async ({ mode, isPreview }) => {
  // 根命令只服务轻量示例；兼容已有的 tide-canvas 等模式名。
  const key = ["development", "production"].includes(mode) ? "canvas" : mode.replace(/^tide-/, "");
  return webConfig("tide", key, isPreview);
});
