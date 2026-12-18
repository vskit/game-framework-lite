import { spawnSync } from "node:child_process";
import { constants } from "node:fs";
import { access, copyFile, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { join, relative } from "node:path";
import { pathToFileURL } from "node:url";
import { adapters, directory, examples, renderer, validateId, webConfig, workspace } from "./projects.mjs";

const help = `npm run game -- <命令> [参数]
  create <id> [canvas|pixi|laya]       新建游戏，默认 canvas
  standalone <路径> [canvas|pixi|laya] 在仓库外创建可独立安装的游戏
  list                                列出游戏
  brief <id>                          读取玩法规格和验收用例（JSON）
  accept <id>                         无画面执行验收并输出结果（JSON）
  check <id>                          检查新游戏的类型、测试和已启用的验收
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
    for (const file of ["index.html", "tsconfig.json", "main.ts", "scene.ts", "model.ts", "model.test.ts",
      "game.spec.json", "acceptance.ts"]) {
      await copyFile(join(workspace, "templates/web", file), join(root, file), constants.COPYFILE_EXCL);
    }
    await writeFile(join(root, "game.json"), JSON.stringify({ renderer: key, acceptance: true }, null, 2) + "\n", { flag: "wx" });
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

async function project(id) {
  const example = examples.includes(id);
  const root = await directory(example ? "examples" : "games", id);
  if (example) return { root, renderer: "canvas", acceptance: false };
  try {
    const config = JSON.parse(await readFile(join(root, "game.json"), "utf8"));
    // 旧项目没有验收文件，保持原检查流程。显式启用时，缺少文件应当失败而非静默跳过。
    if (config?.acceptance !== undefined && typeof config.acceptance !== "boolean") {
      throw new Error("acceptance 必须为布尔值");
    }
    return { root, renderer: renderer(config?.renderer), acceptance: config.acceptance === true };
  } catch (error) {
    throw new Error(`无法加载 games/${id}/game.json：${error.message}`);
  }
}

async function specification(id, project, brief = false) {
  const { parseSpec, evaluate } = await import("./acceptance.ts");
  const path = join(project.root, "game.spec.json");
  const spec = parseSpec(JSON.parse(await readFile(path, "utf8")));
  if (brief) {
    const root = relative(workspace, project.root).replaceAll("\\", "/");
    return { id, root, renderer: project.renderer, spec };
  }
  const { driver } = await import(pathToFileURL(join(project.root, "acceptance.ts")).href);
  if (typeof driver?.decode !== "function" || typeof driver?.create !== "function") {
    throw new Error("acceptance.ts 必须导出含 decode 和 create 的 driver");
  }
  return { id, ...await evaluate(spec, driver) };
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
  if (action === "standalone" && id && !extra.length) {
    const { standalone } = await import("./standalone.mjs");
    await standalone(id, key);
    return;
  }
  const single = ["check", "brief", "accept"].includes(action);
  if ((!single && !["create", "dev", "build", "preview"].includes(action)) || !id || extra.length ||
      (single && key !== undefined)) throw new Error(help);
  if (action === "create") return create(id, key);
  validateId(id);
  const info = await project(id);
  if (action === "brief" || action === "accept") {
    const result = await specification(id, info, action === "brief");
    console.log(JSON.stringify(result));
    if (result.ok === false) process.exitCode = 1;
    return;
  }
  const targets = action === "build" && key === "all" ? Object.keys(adapters) : [renderer(key ?? info.renderer)];
  if (action === "check" || (action === "build" && !examples.includes(id))) {
    check(id);
    if (info.acceptance) {
      const report = await specification(id, info);
      if (!report.ok) throw new Error(`玩法验收失败：${JSON.stringify(report)}`);
      console.log(`${id} 玩法验收：${report.passed}/${report.total}`);
    }
    if (action === "check") return;
  }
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
    if (["brief", "accept"].includes(process.argv[2])) {
      console.log(JSON.stringify({ id: process.argv[3], ok: false, error: error.message }));
    } else console.error(error.message);
    process.exitCode = 1;
  });
}
