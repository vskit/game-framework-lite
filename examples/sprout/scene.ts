import { particleTrack } from "../../src/index.ts";
import type { Sprite2D } from "../../web/sprites.ts";
import { BASE, HEIGHT, SLOTS, WIDTH, type Climb } from "./model.ts";

export interface Artwork {
  sky: HTMLCanvasElement;
  sprout: HTMLCanvasElement;
  island: HTMLCanvasElement;
  star: HTMLCanvasElement;
}

/** 源图、绘制顺序和精灵尺寸在挂载时确定；每帧只更新位置、显隐、旋转和透明度。 */
export function createScene(art: Artwork) {
  const sprites: Sprite2D[] = [];
  function add(image: HTMLCanvasElement, width: number, height = width) {
    const sprite: Sprite2D = { image, width, height, visible: false, x: 0, y: 0, rotation: 0 };
    sprites.push(sprite);
    return sprite;
  }
  function show(sprite: Sprite2D, x: number, y: number, rotation = 0, opacity = 1) {
    sprite.visible = true;
    sprite.x = x;
    sprite.y = y;
    sprite.rotation = rotation;
    sprite.opacity = opacity;
  }
  const sky = add(art.sky, WIDTH, HEIGHT);
  const pads = Array.from({ length: SLOTS }, () => ({
    land: add(art.island, 100, 50), star: add(art.star, 25),
  }));
  const perch = add(art.island, 158, 79);
  const logo = add(art.sprout, 122);
  const sparks = Array.from({ length: 7 }, () => add(art.star, 12));
  const burst = particleTrack({
    count: sparks.length, seed: 32, lifetime: 21, mode: "burst",
    initialize: (_, random) => ({ vx: random() * 7 - 3.5, vy: -2 - random() * 3, gravity: 0.28, spin: 0.12 }),
  });
  const hero = add(art.sprout, 54), wrapped = add(art.sprout, 54);

  function sync(state: Climb, introTime?: number) {
    for (const sprite of sprites) sprite.visible = false;
    show(sky, WIDTH / 2, HEIGHT / 2);
    if (introTime !== undefined) {
      // 封面使用同一套贴图，不推进游戏时间或消耗关卡随机数。
      show(perch, 200, 430);
      show(logo, 200, 324 + 11 * Math.sin(introTime * 3), Math.sin(introTime * 2) * 0.085);
      show(pads[0]!.land, 48, 345, -0.08);
      show(pads[1]!.land, 354, 281, 0.06);
      show(pads[0]!.star, 51, 296 + 4 * Math.cos(introTime * 3), -0.24);
      show(pads[1]!.star, 349, 233 + 4 * Math.sin(introTime * 3), 0.27);
      return;
    }
    const origin = BASE + state.camera;
    const age = state.tick - state.launch;
    for (const island of state.islands) {
      const y = origin - island.y;
      if (y < -55 || y > HEIGHT + 50) continue;
      const slot = pads[island.id % SLOTS]!;
      if (island.id === state.landed) {
        if (age < 22) show(slot.land, island.x, y + 16 + age * 1.2, age * 0.009, 1 - age / 22);
      } else {
        show(slot.land, island.x, y + 16);
        show(slot.star, island.x, y - 26 + 3 * Math.sin(state.tick / 9 + island.id), 0.12);
      }
    }
    if (state.landed && age < 21) {
      const base = state.islands[0]!;
      const particles = burst.sample(age);
      for (let i = 0; i < sparks.length; i++) {
        const p = particles[i]!;
        show(sparks[i]!, base.x + p.x, origin - base.y + p.y, p.rotation, 1 - p.progress);
      }
    }
    const y = origin - state.y - 25;
    const tilt = state.direction * 0.18;
    show(hero, state.x, y, tilt);
    // 跨屏时在另一侧画出剩下的半个角色，逻辑仍然只有一个碰撞点。
    if (state.x < 27 || state.x > WIDTH - 27) {
      show(wrapped, state.x + (state.x < 27 ? WIDTH : -WIDTH), y, tilt);
    }
  }
  return { stage: { width: WIDTH, height: HEIGHT, sprites }, sync };
}
