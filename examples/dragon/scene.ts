import { HEIGHT, WIDTH, type Climb } from "./model.ts";
import { defaultLevel, gateY, STONES } from "./level.ts";

export const textureNames = ["fish", "gate", "dragon", "stone", "rock", "river", "cascade",
  "cliffs", "ripple", "mist", "bubble", "petal"] as const;
export type Artwork<T> = Record<typeof textureNames[number], T>;

/** Images can be Web canvases or native textures. No engine handles enter the model. */
export function createScene<T extends { width: number; height: number }>(art: Artwork<T>, capacity = defaultLevel.rows.length) {
  const sprites: { image: T; width: number; height: number; x: number; y: number; rotation: number; visible: boolean }[] = [];
  function add(image: T, width = image.width, height = image.height) {
    const node = { image, width, height, x: WIDTH / 2, y: HEIGHT / 2, rotation: 0, visible: true };
    sprites.push(node);
    return node;
  }
  // Background textures can be baked at lower resolution on mobile.
  add(art.river, WIDTH, HEIGHT);
  const water = [add(art.cascade, WIDTH, HEIGHT), add(art.cascade, WIDTH, HEIGHT)];
  const banks = [add(art.cliffs, WIDTH, HEIGHT), add(art.cliffs, WIDTH, HEIGHT)];
  const petals = Array.from({ length: 12 }, () => add(art.petal));
  const light = add(art.mist, 760, 760);
  const gate = add(art.gate);
  const rows = Array.from({ length: capacity * STONES }, (_, i) => ({
    spray: add(art.ripple), rock: add(i % 2 ? art.rock : art.stone, 40, 36),
  }));
  const halo = add(art.mist, 240, 240);
  const bubbles = Array.from({ length: 24 }, (_, i) => {
    const d = 5 + i % 11;
    return add(art.bubble, d, d);
  });
  const koi = add(art.fish);
  const dragon = add(art.dragon);
  const stage = { width: WIDTH, height: HEIGHT, sprites };

  function sync(state: Climb, time: number) {
    const { camera, fish, phase } = state;
    const scroll = camera.center.y;
    for (const [i, tile] of water.entries()) {
      tile.y = HEIGHT / 2 + (scroll + time * 255) % HEIGHT - i * HEIGHT;
      banks[i]!.y = HEIGHT / 2 + scroll % HEIGHT - i * HEIGHT;
    }
    petals.forEach((p, i) => {
      p.y = (i * 523 + scroll + time * (75 + i * 6)) % (HEIGHT + 40) - 20;
      p.x = 44 + (i * 317) % 716 + 32 * Math.sin(time + i);
      p.rotation = i + time * 1.4;
    });
    gate.y = light.y = HEIGHT / 2 + scroll - gateY(state.level);
    gate.visible = light.visible = gate.y > -380;
    for (let i = state.level.rows.length * STONES; i < rows.length; i++) {
      rows[i]!.rock.visible = rows[i]!.spray.visible = false;
    }
    state.stones.forEach(({ data }) => {
      const { rock, spray } = rows[data.index]!;
      camera.project(data, rock);
      rock.visible = spray.visible = rock.y > -60 && rock.y < HEIGHT + 60;
      spray.x = rock.x;
      spray.y = rock.y + Math.sin(time * 7 + data.index) * 4;
    });
    camera.project(fish, koi);
    if (phase === "ready") koi.y += 7 * Math.sin(time * 3);
    koi.rotation = Math.atan2(fish.vx, fish.vy) + 0.08 * Math.sin(time * 12);
    halo.x = koi.x;
    halo.y = koi.y;
    koi.visible = halo.visible = phase !== "won";
    bubbles.forEach((p, i) => {
      const distance = (i * 11 + time * 160) % 230;
      p.x = koi.x - Math.sin(koi.rotation) * distance + Math.sin(i * 41 + time) * (14 + distance / 7);
      p.y = koi.y + Math.cos(koi.rotation) * distance + 43;
      p.visible = koi.visible;
    });
    dragon.visible = phase === "won";
    dragon.y = gate.y + 70 + 18 * Math.sin(time * 2);
  }
  return { stage, sync };
}
