import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import assert from "node:assert/strict";

function invoke(...args: string[]) {
  return spawnSync(process.execPath, ["lab.ts", ...args], {
    cwd: join(import.meta.dirname, ".."), encoding: "utf8", timeout: 10_000,
  });
}

test("lab batch saves a reproducible first failure; inspect never overwrites an existing recording", t => {
  const dir = mkdtempSync(join(tmpdir(), "dragon-lab-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const path = join(dir, "loss.json");
  const batch = invoke("batch", "--level", "practice.json", "--seed", "0",
    "--interval", "120", "--count", "5", "--out", path);
  assert.equal(batch.status, 0, batch.stderr);
  const report = JSON.parse(batch.stdout);
  assert.equal(report.wins, 0);
  assert.equal(report.firstLoss.seed, 0);
  const inspect = invoke("inspect", "--replay", path);
  assert.equal(inspect.status, 0, inspect.stderr);
  const { state } = JSON.parse(inspect.stdout);
  assert.equal(state.tick, report.firstLoss.tick);
  assert.equal(state.reason, report.firstLoss.reason);
  assert.equal(state.stones.length, 9);
  const conflict = invoke("inspect", "--replay", path, "--out", path);
  assert.equal(conflict.status, 1);
  assert.match(JSON.parse(conflict.stderr).error, /EEXIST/);
  const before = invoke("inspect", "--replay", path, "--at", String(state.tick - 1));
  assert.equal(JSON.parse(before.stdout).state.phase, "flying");
});

test("lab rejects conflicting options, invalid counts and out-of-range frames as JSON", () => {
  for (const args of [["batch", "--count", "0"], ["inspect", "--at", "100001"],
    ["inspect", "--replay", "unused.json", "--seed", "1"]]) {
    const result = invoke(...args);
    assert.equal(result.status, 1);
    assert.equal(result.stdout, "");
    assert.equal(typeof JSON.parse(result.stderr).error, "string");
  }
});
