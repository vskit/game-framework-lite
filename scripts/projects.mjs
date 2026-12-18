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

// 逐层拒绝符号链接或目录联接，避免创建项目或清空发布目录时写到别处。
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

/** 开发和构建都以游戏自己的 index.html 为入口；预览则直接提供已生成的静态文件。 */
export async function webConfig(id, key, preview = false) {
  validateId(id);
  renderer(key);
  const example = examples.includes(id);
  const source = `${example ? "examples" : "games"}/${id}`;
  const root = await directory(...source.split("/"));
  // 保留已发布的示例 URL。新游戏按项目和渲染器分开，重建时互不清空。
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
      // 在摇树优化之前检查，避免把验收用例、测试和 Node 驱动作为游戏运行时依赖。
      moduleParsed({ id }) {
        const path = id.replaceAll("\\", "/").split("?")[0];
        if (path.endsWith("/scripts/acceptance.ts") ||
            (path.includes(`/${source}/`) && /\/(acceptance\.ts|game\.spec\.json|[^/]+\.test\.ts)$/.test(path))) {
          this.error(`验收或测试文件不可进入发布包：${path}`);
        }
      },
      generateBundle(_, bundle) {
        // 校验打包后的真实依赖图，避免错误的静态导入把其他游戏或整套引擎带进来。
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
