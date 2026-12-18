import { execFileSync } from "node:child_process";
import { copyFile, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { directory, workspace } from "./projects.mjs";

export const manifest = JSON.parse(await readFile(join(workspace, "package.json"), "utf8"));

function entry(path) {
  return { types: `./${path}.d.ts`, import: `./${path}.js` };
}

// 安装包只提供编译过的模块，不携带仓库开发命令、游戏素材或第三方引擎。
function packageManifest() {
  const { name, version, type, sideEffects, engines } = manifest;
  return {
    name, version, type, sideEffects, engines, private: true,
    types: "./src/index.d.ts",
    exports: {
      ".": entry("src/index"),
      "./web": entry("web/canvas"),
      "./web/*": entry("web/*"),
      "./mini/*": entry("mini/*"),
      "./acceptance": entry("scripts/acceptance"),
      "./vite": "./scripts/render.mjs",
    },
    peerDependencies: { "pixi.js": "^8.23.0" },
    peerDependenciesMeta: { "pixi.js": { optional: true } },
  };
}

/** 在空目录重新编译，避免旧 dist 文件、示例产物和本机配置意外混入压缩包。 */
export async function packFramework() {
  const npm = process.env.npm_execpath;
  if (!npm) throw new Error("请通过 npm run pack:framework 或 npm run game -- standalone 调用打包器");
  const output = await directory("dist", "packages");
  await mkdir(output, { recursive: true });
  const stage = await mkdtemp(join(output, ".stage-"));
  try {
    execFileSync(process.execPath, [
      join(workspace, "node_modules/typescript/bin/tsc"), "-p", "scripts/tsconfig.package.json", "--outDir", stage,
    ], { cwd: workspace, stdio: "inherit" });
    await writeFile(join(stage, "package.json"), JSON.stringify(packageManifest(), null, 2) + "\n");
    await copyFile(join(workspace, "scripts/package.md"), join(stage, "README.md"));
    for (const file of ["render.mjs", "laya.mjs"]) {
      await copyFile(join(workspace, "scripts", file), join(stage, "scripts", file));
    }
    const result = execFileSync(process.execPath, [npm, "pack", "--ignore-scripts", "--json"], {
      cwd: stage, encoding: "utf8",
    });
    const [archive] = JSON.parse(result);
    const path = join(output, archive.filename);
    await copyFile(join(stage, archive.filename), path);
    return { path, archive };
  } finally {
    await rm(stage, { recursive: true, force: true });
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { path, archive } = await packFramework();
  console.log(`${path} (${archive.entryCount} 个文件，${archive.size} 字节)`);
}
