import { defineConfig } from "vite";
import { examples, webConfig } from "./scripts/projects.mjs";

export default defineConfig(async ({ mode, isPreview }) => {
  const key = ["development", "production"].includes(mode) ? "canvas" : mode;
  return webConfig(examples[0], key, isPreview);
});
