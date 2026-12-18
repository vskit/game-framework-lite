import assert from "node:assert/strict";
import test from "node:test";
import { AssetManager, Scope } from "../src/index.ts";

test("concurrent owners share one load; only the last exit releases the asset", async () => {
  const a = new Scope(), b = new Scope();
  let created = 0;
  const freed: number[] = [];
  const assets = new AssetManager(() => ++created, id => freed.push(id));
  assert.deepEqual(await Promise.all([assets.acquire(a, "boat"), assets.acquire(b, "boat")]), [1, 1]);
  a.dispose();
  assert.equal(freed.length, 0);
  b.dispose();
  assert.deepEqual(freed, [1]);
  assert.equal(assets.size, 0);
});

test("a late result is destroyed without evicting a new request for the same key", async () => {
  let finish!: (n: number) => void;
  const pending = new Promise<number>(resolve => { finish = resolve; });
  let first = true;
  const freed: number[] = [];
  const assets = new AssetManager(() => {
    if (!first) return 2;
    first = false;
    return pending;
  }, value => freed.push(value));
  const old = new Scope(), current = new Scope();
  const stale = assets.acquire(old, "boat");
  old.dispose();
  assert.equal(await assets.acquire(current, "boat"), 2);
  finish(1);
  await assert.rejects(stale, /disposed/);
  assert.deepEqual(freed, [1]);
  assert.equal(assets.size, 1);
  current.dispose();
  assert.deepEqual(freed, [1, 2]);
});

test("failed loads are evicted and can be retried", async () => {
  const owner = new Scope();
  let tries = 0;
  const assets = new AssetManager(() => {
    if (!tries++) throw new Error("missing");
    return 1;
  }, () => {});
  await assert.rejects(assets.acquire(owner, "boat"), /missing/);
  assert.equal(assets.size, 0);
  assert.equal(await assets.acquire(owner, "boat"), 1);
  owner.dispose();
});
