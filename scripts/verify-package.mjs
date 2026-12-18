import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { packFramework } from "./pack.mjs";

const { path, archive } = await packFramework();
for (const { path: file } of archive.files) {
  assert.match(file, /^(package\.json|README\.md|scripts\/(render|laya)\.mjs|((src|web|mini)\/[^/]+|scripts\/acceptance)\.(js|d\.ts))$/);
}

// 在系统临时目录中安装，避免测试误用仓库自己的 exports、开发依赖或源码。
const cwd = await mkdtemp(join(tmpdir(), "gfl package-"));
try {
  await writeFile(join(cwd, "package.json"), '{"private":true,"type":"module"}');
  execFileSync(process.execPath, [process.env.npm_execpath, "install", "--offline", "--ignore-scripts",
    "--no-audit", "--no-fund", path], { cwd, stdio: "inherit" });
  execFileSync(process.execPath, ["--input-type=module", "-e", `
    import assert from "node:assert/strict";
    import { FixedStep } from "game-framework-lite";
    import { attachSurface } from "game-framework-lite/web";
    import { backend } from "game-framework-lite/web/canvas-view";
    import { viewport } from "game-framework-lite/mini/host";
    import { miniStorage } from "game-framework-lite/mini/services";
    import { evaluate } from "game-framework-lite/acceptance";
    import { standaloneConfig } from "game-framework-lite/vite";
    assert.equal(new FixedStep().advance(1/30, () => {}), 2);
    assert.equal(backend.name, "Canvas 2D");
    for (const fn of [attachSurface, viewport, miniStorage, evaluate]) assert.equal(typeof fn, "function");
    assert.throws(() => import.meta.resolve("pixi.js"), { code: "ERR_MODULE_NOT_FOUND" });
    await assert.rejects(standaloneConfig({ mode: "pixi" }), /npm install pixi.js/);
    assert.match((await standaloneConfig({ mode: "canvas" })).resolve.alias["@renderer"], /canvas-view\\.js$/);
  `], { cwd, stdio: "inherit" });
  console.log(`安装包离线验证通过：${archive.filename}，${archive.size} 字节`);
} finally {
  await rm(cwd, { recursive: true, force: true });
}
