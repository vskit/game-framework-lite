import assert from "node:assert/strict";
import test from "node:test";
import { newGame, rounds, ticksPerStar } from "./model.ts";

test("the game waits for input, counts hits and misses, then stops", () => {
  const game = newGame();
  game.step();
  assert.equal(game.state.tick, 0);
  for (let i = 0; i < rounds; i++) {
    game.move(i === 0 ? 0 : game.state.star);
    for (let tick = 0; tick < ticksPerStar; tick++) game.step();
  }
  game.move(1);
  game.step();
  assert.equal(game.state.caught, rounds - 1);
  assert.equal(game.state.dropped, rounds);
  assert.equal(game.state.running, false);
});
