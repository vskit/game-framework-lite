import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import test from "node:test";

function cli(...args: string[]) {
  return spawnSync(process.execPath, ["scripts/game.mjs", ...args], { encoding: "utf8" });
}

test("scaffold rejects paths, reserved names and unknown targets", () => {
  for (const id of ["../bad", "a\\b", "CON", "com1", "x".repeat(49)]) {
    assert.equal(cli("create", id).status, 1, id);
  }
  assert.match(cli("create", "sprout").stderr, /内置示例/);
  assert.match(cli("create", "bad-target", "all").stderr, /未知渲染器/);
});

test("standalone scaffolding never overwrites a project or nests one inside the framework", t => {
  const parent = mkdtempSync(resolve(tmpdir(), "gfl scaffold-"));
  t.after(() => rmSync(parent, { recursive: true, force: true }));
  const root = resolve(parent, "already-here");
  mkdirSync(root);
  writeFileSync(resolve(root, "main.ts"), "local changes");
  assert.match(cli("standalone", root).stderr, /不会覆盖/);
  assert.equal(readFileSync(resolve(root, "main.ts"), "utf8"), "local changes");
  assert.match(cli("standalone", "inside").stderr, /仓库外目录/);
  assert.match(cli("standalone", resolve(parent, "game-framework-lite")).stderr, /框架包名/);
  assert.match(cli("standalone", resolve(parent, "bad"), "all").stderr, /未知渲染器/);
});

test("scaffold creates a playable project without overwriting an existing directory", t => {
  const id = `test-${randomUUID()}`;
  const root = resolve("games", id);
  const result = cli("create", id, "pixi");
  assert.equal(result.status, 0, result.stderr);
  t.after(() => rmSync(root, { recursive: true, force: true }));
  assert.deepEqual(JSON.parse(readFileSync(resolve(root, "game.json"), "utf8")), { renderer: "pixi", acceptance: true });
  const run = spawnSync(process.execPath, ["--test", resolve(root, "model.test.ts")], {
    encoding: "utf8", env: { ...process.env, NODE_TEST_CONTEXT: undefined },
  });
  assert.equal(run.status, 0, run.stdout + run.stderr);
  assert.match(run.stdout, /the game waits for input/);
  const main = resolve(root, "main.ts");
  writeFileSync(main, "local changes");
  assert.match(cli("create", id).stderr, /不会覆盖/);
  assert.equal(readFileSync(main, "utf8"), "local changes");
});

test("CLI discovers games, validates stored renderer and rejects invalid overrides", t => {
  const id = `test-${randomUUID()}`;
  const root = resolve("games", id);
  const result = cli("create", id);
  assert.equal(result.status, 0, result.stderr);
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const projects = cli("list").stdout.split(/\r?\n/);
  assert.deepEqual(projects.filter(line => line.endsWith("(内置)")), ["sprout (内置)"]);
  assert.ok(projects.includes(id));
  const config = resolve(root, "game.json");
  assert.deepEqual(JSON.parse(readFileSync(config, "utf8")), { renderer: "canvas", acceptance: true });
  assert.match(cli("preview", id, "all").stderr, /未知渲染器/);
  assert.match(cli("build", id, "../other").stderr, /未知渲染器/);
  assert.match(cli("preview", id).stderr, /请先构建/);
  writeFileSync(config, '{"renderer":["canvas"]}');
  assert.match(cli("check", id).stderr, /未知渲染器/);
});

test("brief is read-only and accept reports the first wrong field with a failing exit code", t => {
  const id = `test-${randomUUID()}`;
  const root = resolve("games", id);
  const result = cli("create", id);
  assert.equal(result.status, 0, result.stderr);
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const accepted = cli("accept", id);
  assert.equal(accepted.status, 0, accepted.stdout);
  assert.equal(JSON.parse(accepted.stdout).passed, 3);
  const { spec } = JSON.parse(cli("brief", id).stdout);
  spec.cases[1].checkpoints[2].expect.caught = 99;
  writeFileSync(resolve(root, "game.spec.json"), JSON.stringify(spec));
  const failed = cli("accept", id);
  assert.equal(failed.status, 1);
  assert.deepEqual(JSON.parse(failed.stdout).cases[1], {
    name: spec.cases[1].name, ok: false, at: 72, field: "caught", expected: 99, actual: 1,
  });
  writeFileSync(resolve(root, "acceptance.ts"), 'throw new Error("不可执行");');
  assert.equal(cli("brief", id).status, 0);
  assert.match(JSON.parse(cli("accept", id).stdout).error, /不可执行/);
  rmSync(resolve(root, "game.spec.json"));
  const absent = cli("brief", id);
  assert.equal(absent.status, 1);
  assert.match(JSON.parse(absent.stdout).error, /game.spec.json/);
});
