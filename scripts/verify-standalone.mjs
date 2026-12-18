import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { copyFile, mkdir, mkdtemp, readFile, rename, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { manifest } from "./pack.mjs";
import { layaLibraries } from "./laya.mjs";
import { workspace } from "./projects.mjs";

// 本测试会从 npm 安装独立项目的工具依赖。单独运行，避免常规 verify 强制访问网络。
const parent = await mkdtemp(join(tmpdir(), "gfl external-"));
let cwd = join(parent, "star-boat");
const env = {
  ...process.env,
  LAYA_LIBS: join(parent, "laya33"),
  npm_config_audit: "false", npm_config_fund: "false",
};
function node(args, output = "inherit") {
  return execFileSync(process.execPath, args, { cwd, env, stdio: output, encoding: "utf8", timeout: 180000 });
}
const npm = (...args) => node([process.env.npm_execpath, ...args]);
const json = async file => JSON.parse(await readFile(join(cwd, file), "utf8"));

try {
  execFileSync(process.execPath, ["scripts/game.mjs", "standalone", cwd], { cwd: workspace, stdio: "inherit" });
  const pkg = await json("package.json");
  assert.deepEqual(pkg.dependencies, { [manifest.name]: `file:vendor/${manifest.name}-${manifest.version}.tgz` });
  npm("install", "--ignore-scripts", "--prefer-offline");
  assert.ok(!(await json("package-lock.json")).packages["node_modules/pixi.js"]);
  // 改变项目绝对路径后用锁文件重装，确认无需访问原位置、框架源码或网络。
  const moved = join(parent, "moved project");
  await rename(cwd, moved);
  cwd = moved;
  npm("ci", "--ignore-scripts", "--offline");
  const brief = node([process.env.npm_execpath, "run", "--silent", "brief"], "pipe");
  assert.equal(JSON.parse(brief).spec.cases.length, 3);
  npm("run", "build");
  const html = await readFile(join(cwd, "dist/canvas/index.html"), "utf8");
  assert.match(html, /拾星小舟/);
  node(["--input-type=module", "-e", `
    import assert from "node:assert/strict";
    import { createServer, preview } from "vite";
    const options = { host: "127.0.0.1", port: 0 };
    for (const dev of [true, false]) {
      const server = dev ? await createServer({ server: options }) : await preview({ preview: options });
      try {
        if (dev) await server.listen();
        const base = server.resolvedUrls.local[0];
        const get = async file => {
          const response = await fetch(new URL(file, base), { signal: AbortSignal.timeout(10000) });
          assert.equal(response.status, 200);
          return response.text();
        };
        const page = await get("/");
        assert.match(page, /拾星小舟/);
        const script = dev ? "./main.ts" : page.match(/src="([^"]+\\.js)"/)[1];
        assert.match(await get(script), dev ? /canvas-view|game-framework-lite/ : /Canvas 2D/);
      } finally { await server.close(); }
    }
  `]);
  npm("install", "--ignore-scripts", "--prefer-offline", `pixi.js@${manifest.devDependencies["pixi.js"]}`);
  // 从已校验的本机缓存准备独立的引擎目录。全新克隆首次运行也会下载并校验。
  await layaLibraries();
  await mkdir(env.LAYA_LIBS);
  const cache = resolve(process.env.LAYA_LIBS ?? join(workspace, ".tools/laya33"));
  for (const name of ["laya.core.js", "laya.webgl_2D.js"]) {
    await copyFile(join(cache, name), join(env.LAYA_LIBS, name));
  }
  for (const key of ["pixi", "laya"]) {
    npm("run", "build", "--", "--mode", key);
    assert.match(await readFile(join(cwd, "dist", key, "index.html"), "utf8"), /拾星小舟/);
  }
  assert.equal(await readFile(join(cwd, "dist/canvas/index.html"), "utf8"), html);
  console.log("独立项目：迁移后离线重装、开发与预览、类型与玩法验收、三种后端独立构建通过");
} finally {
  await rm(parent, { recursive: true, force: true, maxRetries: 3 });
}
