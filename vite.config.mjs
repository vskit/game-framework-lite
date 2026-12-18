import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import { layaLibraries } from "./scripts/laya.mjs";

const targets = {
  canvas: { entry: "canvas-view", out: "demo" },
  pixi: { entry: "pixi", out: "pixi" },
  laya: { entry: "laya", out: "laya" },
};

export default defineConfig(async ({ mode, isPreview }) => {
  const tide = mode.startsWith("tide-");
  const key = ["development", "production"].includes(mode) ? "canvas" : mode.replace(/^tide-/, "");
  if (!Object.hasOwn(targets, key)) throw new Error(`Unknown renderer: ${key}`);
  const target = targets[key];
  const project = fileURLToPath(new URL("./", import.meta.url));
  const output = `dist/${tide ? "tide-" : ""}${target.out}`;
  return {
    root: tide || isPreview ? project : fileURLToPath(new URL("./examples/dragon/", import.meta.url)),
    server: { fs: { allow: [project] } },
    base: "./",
    resolve: { alias: { "@renderer": fileURLToPath(new URL(`./web/${target.entry}.ts`, import.meta.url)) } },
    build: { outDir: fileURLToPath(new URL(output, import.meta.url)), emptyOutDir: true },
    plugins: [key === "laya" && !isPreview && await layaLibraries(), {
      name: "check-renderer-isolation",
      generateBundle(_, bundle) {
        const modules = Object.values(bundle).flatMap(file => file.type === "chunk" ? file.moduleIds : []);
        const includes = path => modules.some(id => id.replaceAll("\\", "/").includes(path));
        if (["inspector.ts", "inspector.css", "debug.ts", "lab.ts"].some(file => includes(`/examples/dragon/${file}`))) {
          this.error(`Development tools leaked into ${mode}`);
        }
        if (!includes(`/examples/${tide ? "tide" : "dragon"}/main.ts`) ||
            includes(`/examples/${tide ? "dragon" : "tide"}/`)) {
          this.error(`Unexpected game modules in ${mode}`);
        }
        for (const { entry } of Object.values(targets)) {
          if (includes(`/web/${entry}.ts`) !== (entry === target.entry)) {
            this.error(`Unexpected adapter graph: ${entry} in ${key}`);
          }
        }
        if (includes("/node_modules/pixi.js/") !== (key === "pixi")) {
          this.error(`Incorrect PixiJS dependency in ${key}`);
        }
        const libraries = Object.keys(bundle).filter(file => file.startsWith("laya-engine/"));
        if (libraries.length !== (key === "laya" ? 2 : 0)) this.error(`Unexpected LayaAir files in ${key}`);
      },
    }],
  };
});
