import type { Sprite2D, Stage2D } from "../../web/sprites.ts";
import { BOAT_Y, laneX, SPEED, type Voyage } from "./model.ts";

type Art = Pick<Sprite2D, "width" | "height" | "image">;
export type Artwork = Record<"sea" | "waves" | "left" | "right" | "letter" | "reef" | "foam" | "boat", Art>;

/** Keep the same slots across frames and restarts so engines can retain native sprites. */
export function createScene(art: Artwork) {
  const sprites: Sprite2D[] = [];
  function add(source: Art, x = 0, y = 0) {
    const sprite = { ...source, x, y, rotation: 0, visible: true };
    sprites.push(sprite);
    return sprite;
  }
  add(art.sea, 200, 320);
  const waves = [add(art.waves, 200), add(art.waves, 200)];
  const left = add(art.left, -18);
  const right = add(art.right, 421);
  const gates = Array.from({ length: 4 }, () => ({ letter: add(art.letter), reef: add(art.reef) }));
  const wake = Array.from({ length: 24 }, () => add(art.foam));
  const boat = add(art.boat, 200, BOAT_Y);
  const stage: Stage2D = { width: 400, height: 640, sprites };

  function sync(state: Voyage, idle: number) {
    const scroll = state.tick * SPEED;
    const time = state.tick + idle;
    waves.forEach((tile, i) => { tile.y = 336 + scroll % 672 - i * 672; });
    left.y = (scroll + 323) % 940 - 150;
    right.y = (scroll + 735) % 940 - 150;
    gates.forEach(({ letter, reef }, i) => {
      const gate = state.gates[i];
      reef.visible = !!gate && gate.y >= -40;
      letter.visible = reef.visible && !gate?.collected;
      if (!gate) return;
      letter.x = laneX(gate.mail);
      letter.y = gate.y + Math.sin(time / 17 + gate.mail) * 2;
      reef.x = laneX(gate.reef);
      reef.y = gate.y;
    });
    wake.forEach((foam, i) => {
      const d = (time * 3 + i * 6) % 144;
      foam.x = state.x + (i % 2 ? 1 : -1) * (16 + d / 4);
      foam.y = BOAT_Y + d + 12;
    });
    boat.x = state.x;
    boat.rotation = (laneX(state.lane) - state.x) * 0.0018 + 0.025 * Math.sin(time / 15);
  }
  return { stage, sync };
}
