import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import test from "node:test";

function cli(...args: string[]) {
  return spawnSync(process.execPath, ["scripts/game.mjs", ...args], { encoding: "utf8" });
}

test("scaffold rejects paths, reserved names and unknown targets", () => {
  for (const id of ["../bad", "a\\b", "CON", "com1", "x".repeat(49), "dragon", "tide"]) {
    assert.equal(cli("create", id).status, 1, id);
  }
  assert.match(cli("create", "bad-target", "all").stderr, /未知渲染器/);
});

test("scaffold creates a playable project without overwriting an existing directory", t => {
  const id = `test-${randomUUID()}`;
  const root = resolve("games", id);
  const result = cli("create", id, "pixi");
  assert.equal(result.status, 0, result.stderr);
  t.after(() => rmSync(root, { recursive: true, force: true }));
  assert.deepEqual(JSON.parse(readFileSync(resolve(root, "game.json"), "utf8")), { renderer: "pixi" });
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
  assert.ok(cli("list").stdout.split(/\r?\n/).includes(id));
  const config = resolve(root, "game.json");
  assert.deepEqual(JSON.parse(readFileSync(config, "utf8")), { renderer: "canvas" });
  assert.match(cli("preview", id, "all").stderr, /未知渲染器/);
  assert.match(cli("build", id, "../other").stderr, /未知渲染器/);
  assert.match(cli("preview", id).stderr, /请先构建/);
  writeFileSync(config, '{"renderer":["canvas"]}');
  assert.match(cli("check", id).stderr, /未知渲染器/);
});
