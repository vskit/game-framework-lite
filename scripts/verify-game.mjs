import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { appendFile, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { run } from "./game.mjs";
import { build as bundle } from "vite";
import { directory, webConfig } from "./projects.mjs";

// Exercise the real CLI and Vite hosts without modifying a developer's games.
const id = `verify-${randomUUID()}`;
const cli = (...args) => execFileSync(process.execPath, ["scripts/game.mjs", ...args], { stdio: "inherit" });
async function serve(args, check) {
  const server = await run(args);
  try {
    const base = server.resolvedUrls.local[0];
    await check(async path => {
      const response = await fetch(new URL(path, base), { signal: AbortSignal.timeout(10000) });
      assert.equal(response.status, 200, path);
      return response.text();
    });
  } finally {
    await server.close();
  }
}

const output = await directory("dist", "games");
await mkdir(output, { recursive: true });
const build = join(output, id);
await mkdir(build);
try {
  cli("create", id, "pixi");
  const project = await directory("games", id);
  try {
    await serve(["dev", id, "canvas"], async get => {
      assert.match(await get("/"), /拾星小舟/);
      assert.match(await get("/main.ts"), /canvas-view\.ts/);
    });
    cli("build", id, "all");
    for (const key of ["canvas", "pixi", "laya"]) {
      // Omit the override once to exercise the persisted default.
      await serve(key === "pixi" ? ["preview", id] : ["preview", id, key], async get => {
        const html = await get("/");
        assert.equal(html, await readFile(join(build, key, "index.html"), "utf8"));
        const script = html.match(/src="([^"]+\.js)"/)?.[1];
        assert.ok(script);
        const js = await get(script);
        assert.match(js, { canvas: /Canvas 2D/, pixi: /PixiJS/, laya: /LayaAir/ }[key]);
        if (key === "laya") assert.match(await get("/laya-engine/laya.core.js"), /LayaEnv/);
      });
    }
    // 错误期望必须阻断正式构建，并保留上一版可用产物。
    const html = join(build, "canvas", "index.html");
    const previous = await readFile(html, "utf8");
    const specFile = join(project, "game.spec.json");
    const spec = JSON.parse(await readFile(specFile, "utf8"));
    spec.cases[0].checkpoints[0].expect.dropped = 99;
    await writeFile(specFile, JSON.stringify(spec));
    await assert.rejects(run(["build", id, "canvas"]), /玩法验收失败/);
    assert.equal(await readFile(html, "utf8"), previous);

    // 用同一临时目录模拟没有验收文件的旧项目，不改动工作区里任何已有游戏。
    await writeFile(join(project, "game.json"), JSON.stringify({ renderer: "canvas" }));
    await rm(specFile);
    await rm(join(project, "acceptance.ts"));
    cli("check", id);

    // 即使导入项没有被使用，生产构建也必须拒绝游戏入口依赖验收模块。
    await writeFile(join(project, "acceptance.ts"), "export const dummy = 1;");
    await appendFile(join(project, "main.ts"), '\nimport "./acceptance.ts";\n');
    const config = await webConfig(id, "canvas");
    await assert.rejects(bundle({ ...config, configFile: false, logLevel: "silent",
      build: { ...config.build, write: false } }), /验收或测试文件不可进入发布包/);
    console.log("脚手架：三端构建与预览、验收失败拦截、旧项目兼容及测试文件隔离通过");
  } finally {
    await rm(project, { recursive: true, force: true });
  }
} finally {
  await rm(build, { recursive: true, force: true });
}
