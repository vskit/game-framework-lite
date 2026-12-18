import assert from "node:assert/strict";
import test from "node:test";
import { createScene } from "../examples/tide/scene.ts";
import { BOAT_Y, createVoyage, result } from "../examples/tide/model.ts";

test("the view reuses its slots across a whole voyage without modifying simulation", async () => {
  const art = () => ({ image: {} as HTMLCanvasElement, width: 1, height: 1 });
  const assets = {
    sea: art(), waves: art(), left: art(), right: art(),
    letter: art(), reef: art(), boat: art(), foam: art(),
  };
  const view = createScene(assets);
  const slots = view.stage.sprites.slice();
  const run = await createVoyage(2026);
  for (let i = 0; i < 1360; i++) {
    const state = run.state;
    const before = result(state);
    view.sync(state, 0);
    assert.deepEqual(result(state), before);
    const reefs = slots.filter(s => s.image === assets.reef.image && s.visible);
    assert.equal(reefs.length, state.gates.filter(g => g.y >= -40).length);
    assert.equal(slots.at(-1)?.x, state.x);
    run.step([state.gates.find(gate => gate.y < BOAT_Y)!.mail]);
  }
  assert.ok(slots.every((sprite, i) => sprite === view.stage.sprites[i]));
  assert.equal(run.state.phase, "arrived");
  run.dispose();
});
