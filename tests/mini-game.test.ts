import assert from "node:assert/strict";
import test from "node:test";
import { mountDragon } from "../examples/dragon/mini-game.ts";
import { summary } from "../examples/dragon/model.ts";
import { demonstration } from "../examples/dragon/replay.ts";
import { session } from "../examples/dragon/session.ts";
import { device } from "./mini-device.ts";

const flush = () => new Promise<void>(resolve => setImmediate(resolve));

test("mini HUD consumes controls; hide freezes time, resume and checkpoint revival are explicit", async () => {
  const d = device();
  const app = mountDragon(d.api, d.clock);
  await app.ready;
  const run = app.run!;
  d.frame(0);
  d.tap(500, 65);
  d.frame(20);
  assert.equal(d.store.size, 1);
  assert.equal(run.state.tick, 0);
  d.tap(200, 1000);
  d.frame(40);
  assert.equal(run.state.jumps, 1);
  assert.ok(run.state.fish.vx < 0);
  assert.deepEqual(d.effects, []);
  d.events.hide!();
  const before = summary(run.state);
  d.events.show!();
  d.frame(20000);
  assert.deepEqual(summary(run.state), before);
  assert.ok(d.labels.includes("已暂停"));
  d.tap(210, 1300);
  for (let i = 1; i <= 150; i++) d.frame(20000 + i * 20);
  assert.equal(run.state.phase, "lost");
  assert.ok(d.labels.includes("原关复活"));
  d.tap(210, 1300);
  d.frame(23020);
  assert.equal(run.state.revives, 1);
  assert.equal(run.state.phase, "ready");
  assert.equal(run.state.jumps, 1);
  app.dispose();
  assert.equal(run.state.stones.size, 0);
  assert.deepEqual(d.events, {});
});

test("native demo and replay reach exactly the same gate as the headless session", async () => {
  const tape = await demonstration(2026);
  const expected = await session(2026, tape);
  for (let i = 0; i < tape.ticks; i++) expected.step();
  const d = device();
  const app = mountDragon(d.api, d.clock);
  await app.ready;
  d.frame(0);
  let ms = 0;
  for (const [x, y] of [[690, 65], [550, 1300]] as const) {
    d.tap(x, y);
    await flush();
    assert.ok(app.run?.replaying);
    for (let i = 0; i <= tape.ticks; i++) d.frame(ms += 1000 / 60);
    assert.deepEqual(summary(app.run.state), summary(expected.state));
    assert.ok(d.labels.includes("回放 · 跃门化龙"));
  }
  assert.equal(d.store.size, 0);
  assert.deepEqual(d.effects, []);
  app.dispose();
  expected.dispose();
});

test("image failure can retry on the original screen and disposal cancels late startup", async () => {
  const d = device();
  let screens = 0;
  d.api.createCanvas = () => { screens++; return d.canvas; };
  const image = d.api.createImage;
  d.api.createImage = () => { throw new Error("unavailable"); };
  const app = mountDragon(d.api, d.clock);
  await app.ready;
  d.frame(0);
  assert.ok(d.labels.includes("轻点重试"));
  d.api.createImage = image;
  d.tap(300, 400);
  await flush();
  assert.equal(app.run?.state.phase, "ready");
  assert.equal(screens, 1);
  app.dispose();
  const fresh = device();
  const late = mountDragon(fresh.api, fresh.clock);
  late.dispose();
  await late.ready;
  assert.equal(late.run, undefined);
  assert.equal(fresh.frames.size, 0);
});
