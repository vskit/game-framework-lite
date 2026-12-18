import { defineConfig } from "vite";
import { webConfig } from "./scripts/projects.mjs";

export default defineConfig(async ({ mode, isPreview }) => {
  const tide = mode.startsWith("tide-");
  const key = ["development", "production"].includes(mode) ? "canvas" : mode.replace(/^tide-/, "");
  return webConfig(tide ? "tide" : "dragon", key, isPreview);
});
