import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { run } from "./game.mjs";
import { directory } from "./projects.mjs";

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
    console.log("脚手架：开发服务、类型检查、逻辑测试、三个独立发布目录及 HTTP 预览通过");
  } finally {
    await rm(project, { recursive: true, force: true });
  }
} finally {
  await rm(build, { recursive: true, force: true });
}
