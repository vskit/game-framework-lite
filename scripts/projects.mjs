import { lstat } from "node:fs/promises";
import { resolve } from "node:path";
import { layaLibraries } from "./laya.mjs";

export const workspace = resolve(import.meta.dirname, "..");
export const adapters = Object.freeze({ canvas: "canvas-view", pixi: "pixi", laya: "laya" });
export const examples = ["dragon", "tide"];

export function validateId(id) {
  if (typeof id !== "string" || !/^[a-z][a-z0-9-]{0,47}$/.test(id) ||
      /^(con|prn|aux|nul|com[0-9]|lpt[0-9])$/.test(id)) {
    throw new Error("游戏 ID 需以小写字母开头，限 1–48 个小写字母、数字和连字符，不能使用设备名");
  }
  return id;
}

export function renderer(key) {
  if (typeof key !== "string" || !Object.hasOwn(adapters, key)) {
    throw new Error(`未知渲染器 ${JSON.stringify(key)}，可选 canvas、pixi、laya`);
  }
  return key;
}

// Never let a linked directory redirect scaffolding or Vite's emptyOutDir.
export async function directory(...parts) {
  let path = workspace;
  for (const part of parts) {
    path = resolve(path, part);
    const stat = await lstat(path).catch(error => {
      if (error.code !== "ENOENT") throw error;
    });
    if (stat && !stat.isDirectory()) throw new Error(`需要普通目录，不能是文件或链接：${path}`);
  }
  return path;
}

export async function webConfig(id, key, preview = false) {
  validateId(id);
  renderer(key);
  const example = examples.includes(id);
  const source = `${example ? "examples" : "games"}/${id}`;
  const root = id === "tide" ? workspace : await directory(...source.split("/"));
  const legacy = (id === "tide" ? "tide-" : "") + (key === "canvas" ? "demo" : key);
  const outDir = example ? await directory("dist", legacy) : await directory("dist", "games", id, key);
  return {
    root: preview ? workspace : root,
    server: { fs: { allow: [workspace] } },
    base: "./",
    resolve: { alias: { "@renderer": resolve(workspace, `web/${adapters[key]}.ts`) } },
    build: { outDir, emptyOutDir: true },
    plugins: [key === "laya" && !preview && await layaLibraries(), {
      name: "check-renderer-isolation",
      generateBundle(_, bundle) {
        const modules = Object.values(bundle).flatMap(file => file.type === "chunk" ? file.moduleIds : [])
          .map(path => path.replaceAll("\\", "/"));
        const includes = path => modules.some(module => module.includes(path));
        const prefix = workspace.replaceAll("\\", "/") + "/";
        const games = modules.filter(path => path.startsWith(prefix)).map(path => path.slice(prefix.length))
          .filter(path => /^(games|examples)\//.test(path));
        if (!games.includes(`${source}/main.ts`) || games.some(path => !path.startsWith(`${source}/`))) {
          this.error(`Unexpected game modules in ${id}/${key}`);
        }
        if (id === "dragon" && ["inspector.ts", "inspector.css", "debug.ts", "lab.ts"]
          .some(file => includes(`/examples/dragon/${file}`))) {
          this.error(`Development tools leaked into ${id}/${key}`);
        }
        for (const entry of Object.values(adapters)) {
          if (includes(`/web/${entry}.ts`) !== (entry === adapters[key])) {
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
}
