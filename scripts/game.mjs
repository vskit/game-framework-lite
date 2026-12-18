import { spawnSync } from "node:child_process";
import { constants } from "node:fs";
import { access, copyFile, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { join, relative } from "node:path";
import { pathToFileURL } from "node:url";
import { adapters, directory, examples, renderer, validateId, webConfig, workspace } from "./projects.mjs";

const help = `npm run game -- <命令> [参数]
  create <id> [canvas|pixi|laya]       新建游戏，默认 canvas
  list                                列出游戏
  check <id>                          检查新游戏的类型和逻辑测试
  dev <id> [canvas|pixi|laya]          开发服务
  build <id> [canvas|pixi|laya|all]    独立构建，all 分别生成三份
  preview <id> [canvas|pixi|laya]      预览已构建的版本`;

async function create(id, key = "canvas") {
  validateId(id);
  renderer(key);
  if (examples.includes(id)) throw new Error(`${id} 是内置示例，请换一个 ID`);
  const parent = await directory("games");
  await mkdir(parent, { recursive: true });
  const root = join(parent, id);
  // Only roll back after exclusive creation: an existing project is never ours.
  try {
    await mkdir(root);
  } catch (error) {
    if (error.code === "EEXIST") throw new Error(`games/${id} 已存在，不会覆盖`);
    throw error;
  }
  try {
    for (const file of ["index.html", "tsconfig.json", "main.ts", "scene.ts", "model.ts", "model.test.ts"]) {
      await copyFile(join(workspace, "templates/web", file), join(root, file), constants.COPYFILE_EXCL);
    }
    await writeFile(join(root, "game.json"), JSON.stringify({ renderer: key }, null, 2) + "\n", { flag: "wx" });
  } catch (error) {
    await rm(root, { recursive: true, force: true });
    throw error;
  }
  console.log(`已创建 games/${id} (${key})\n运行 npm run game -- dev ${id} 开始开发`);
}

async function list() {
  for (const id of examples) console.log(`${id} (内置)`);
  const parent = await directory("games");
  const entries = await readdir(parent, { withFileTypes: true }).catch(error => {
    if (error.code !== "ENOENT") throw error;
    return [];
  });
  for (const entry of entries) {
    if (entry.isDirectory() && await access(join(parent, entry.name, "game.json")).then(() => true, () => false)) {
      console.log(entry.name);
    }
  }
}

async function defaultRenderer(id) {
  if (examples.includes(id)) return "canvas";
  const root = await directory("games", id);
  try {
    return renderer(JSON.parse(await readFile(join(root, "game.json"), "utf8"))?.renderer);
  } catch (error) {
    throw new Error(`无法加载 games/${id}/game.json：${error.message}`);
  }
}

function check(id) {
  if (examples.includes(id)) throw new Error("内置示例请使用 npm run check 和 npm test");
  const cwd = join(workspace, "games", id);
  for (const args of [
    [join(workspace, "node_modules/typescript/bin/tsc"), "-p", "tsconfig.json", "--noEmit"],
    ["--test", "**/*.test.ts"],
  ]) {
    const result = spawnSync(process.execPath, args, { cwd, stdio: "inherit" });
    if (result.error) throw result.error;
    if (result.status !== 0) throw new Error(`${id} 检查失败`);
  }
}

export async function run([action, id, key, ...extra]) {
  if (!action || action === "--help") return console.log(help);
  if (action === "list" && !id) return list();
  if (!["create", "check", "dev", "build", "preview"].includes(action) || !id || extra.length ||
      (action === "check" && key !== undefined)) throw new Error(help);
  if (action === "create") return create(id, key);
  validateId(id);
  const fallback = await defaultRenderer(id);
  if (action === "check") return check(id);
  const targets = action === "build" && key === "all" ? Object.keys(adapters) : [renderer(key ?? fallback)];
  if (action === "build" && !examples.includes(id)) check(id);
  const vite = await import("vite");
  for (const target of targets) {
    const config = await webConfig(id, target, action === "preview");
    config.configFile = false;
    config.mode = target;
    if (action === "build") {
      await vite.build(config);
      console.log(`${id}/${target} → ${relative(workspace, config.build.outDir)}`);
      continue;
    }
    if (action === "preview") {
      await access(join(config.build.outDir, "index.html")).catch(() => {
        throw new Error(`请先构建：npm run game -- build ${id} ${target}`);
      });
      return vite.preview(config);
    }
    const server = await vite.createServer(config);
    await server.listen();
    return server;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  run(process.argv.slice(2)).then(server => server?.printUrls()).catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
