import { particleTrack, type Region } from "../../src/index.ts";
import { HEIGHT, HZ, WIDTH, type Climb } from "./model.ts";
import { defaultLevel, gateY, STONES } from "./level.ts";
import { frames, swim } from "./sheet.ts";

export const textureNames = ["gate", "dragon", "river", "cascade", "cliffs", "mist", "sheet"] as const;
export type Artwork<T> = Record<typeof textureNames[number], T>;
interface Sprite<T> {
  image: T; width: number; height: number; x: number; y: number; rotation: number; visible: boolean;
  region?: Region; opacity?: number;
}

/** Images can be Web canvases or native textures. No engine handles enter the model. */
export function createScene<T extends { width: number; height: number }>(art: Artwork<T>, capacity = defaultLevel.rows.length) {
  const sprites: Sprite<T>[] = [];
  function add(image: T, width = image.width, height = image.height): Sprite<T> {
    const node = { image, width, height, x: WIDTH / 2, y: HEIGHT / 2, rotation: 0, visible: true };
    sprites.push(node);
    return node;
  }
  function tile(region: Region, width = region.width, height = region.height) {
    const sprite = add(art.sheet, width, height);
    sprite.region = region;
    return sprite;
  }
  // Background textures can be baked at lower resolution on mobile.
  add(art.river, WIDTH, HEIGHT);
  const water = [add(art.cascade, WIDTH, HEIGHT), add(art.cascade, WIDTH, HEIGHT)];
  const banks = [add(art.cliffs, WIDTH, HEIGHT), add(art.cliffs, WIDTH, HEIGHT)];
  const petals = Array.from({ length: 12 }, () => tile(frames.petal));
  const light = add(art.mist, 760, 760);
  const gate = add(art.gate);
  const rows = Array.from({ length: capacity * STONES }, (_, i) => ({
    spray: tile(frames.ripple), rock: tile(i % 2 ? frames.rock : frames.stone),
  }));
  const halo = add(art.mist, 240, 240);
  const trail = particleTrack({
    count: 24, seed: 44, lifetime: 66, mode: "stream",
    initialize: (_, rand) => ({ x: rand() * 26 - 13, y: 45, vx: rand() - 0.5, vy: 2.5 + rand() }),
  });
  const bubbles = Array.from({ length: trail.count }, (_, i) => {
    const d = 5 + i % 11;
    return tile(frames.bubble, d, d);
  });
  const koi = tile(frames.straight);
  const dragon = add(art.dragon);
  const splash = particleTrack({
    count: 22, seed: 716, lifetime: 32, mode: "burst",
    initialize: (_, rand) => ({
      vx: rand() * 10 - 5, vy: -2 - rand() * 7, gravity: 0.5, spin: rand() * 0.2,
    }),
  });
  const celebration = particleTrack({
    count: splash.count, seed: 811, lifetime: 100, mode: "stream",
    initialize: (_, rand) => ({
      x: rand() * 610 - 305, y: 340, vx: rand() - 0.5, vy: -5 - rand() * 3, spin: 0.07,
    }),
  });
  const sparks = Array.from({ length: splash.count }, (_, i) => tile(frames.glint, 10 + i % 12, 10 + i % 12));
  const origin = { x: 0, y: 0 };
  const stage = { width: WIDTH, height: HEIGHT, sprites };

  function sync(state: Climb, time: number) {
    const { camera, fish, phase } = state;
    const tick = phase === "ready" || phase === "won" ? Math.floor(time * HZ) : state.tick;
    if (phase === "flying" || phase === "lost") time = tick / HZ;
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
    koi.region = swim.at(tick);
    if (phase === "ready") koi.y += 7 * Math.sin(time * 3);
    koi.rotation = Math.atan2(fish.vx, fish.vy) + 0.08 * Math.sin(time * 12);
    halo.x = koi.x;
    halo.y = koi.y;
    koi.visible = halo.visible = phase !== "won";
    const sin = Math.sin(koi.rotation), cos = Math.cos(koi.rotation);
    const foam = trail.sample(tick);
    bubbles.forEach((p, i) => {
      const b = foam[i]!;
      p.x = koi.x + b.x * cos - b.y * sin;
      p.y = koi.y + b.y * cos + b.x * sin;
      p.opacity = 1 - b.progress;
      p.visible = koi.visible;
    });
    dragon.visible = phase === "won";
    dragon.y = gate.y + 70 + 18 * Math.sin(time * 2);
    const clear = state.lastClear;
    const particles = dragon.visible ? celebration.sample(tick)
      : clear && phase === "flying" ? splash.sample(tick - clear.tick) : undefined;
    if (clear) camera.project(clear, origin);
    sparks.forEach((sprite, i) => {
      const p = particles?.[i];
      sprite.visible = !!p && p.progress < 1;
      if (!p || !sprite.visible) return;
      sprite.x = (dragon.visible ? dragon.x : origin.x) + p.x;
      sprite.y = (dragon.visible ? dragon.y : origin.y) + p.y;
      sprite.rotation = p.rotation;
      sprite.opacity = dragon.visible ? Math.sin(p.progress * Math.PI) : 1 - p.progress;
    });
  }
  return { stage, sync };
}
