import { resolve } from "node:path";
import { checkedDirectory, renderConfig, renderer } from "./render.mjs";
export { adapters, renderer } from "./render.mjs";

export const workspace = resolve(import.meta.dirname, "..");
export const examples = ["dragon", "tide"];

export function validateId(id) {
  if (typeof id !== "string" || !/^[a-z][a-z0-9-]{0,47}$/.test(id) ||
      /^(con|prn|aux|nul|com[0-9]|lpt[0-9])$/.test(id)) {
    throw new Error("游戏 ID 需以小写字母开头，限 1–48 个小写字母、数字和连字符，不能使用设备名");
  }
  return id;
}

export const directory = (...parts) => checkedDirectory(workspace, ...parts);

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
  const config = await renderConfig(key, preview, name => resolve(workspace, `web/${name}.ts`));
  return {
    ...config,
    root: preview ? workspace : root,
    server: { fs: { allow: [workspace] } },
    build: { outDir, emptyOutDir: true },
    plugins: [...config.plugins, {
      name: "check-game-isolation",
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
      },
    }],
  };
}
