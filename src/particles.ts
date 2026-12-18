import { seededRandom } from "./simulation.ts";

export interface ParticleSpec {
  x?: number;
  y?: number;
  vx: number;
  vy: number;
  gravity?: number;
  angle?: number;
  spin?: number;
}

export interface Particle {
  x: number;
  y: number;
  rotation: number;
  /** Normalized lifetime in [0, 1]; 1 means expired. */
  progress: number;
}

/** Ballistic local-space particles: pixels and radians per tick. The deterministic
 * initializer runs once, and every sample overwrites the same fixed-size buffer. */
export function particleTrack(options: {
  count: number;
  seed: number;
  lifetime: number;
  mode: "burst" | "stream";
  initialize(index: number, random: () => number): ParticleSpec;
}) {
  const { count, seed, lifetime, mode, initialize } = options;
  if (![count, lifetime].every(n => Number.isSafeInteger(n) && n > 0)) throw new RangeError("Invalid particle track");
  const random = seededRandom(seed);
  const sources = Array.from({ length: count }, (_, i) => {
    const { x = 0, y = 0, vx, vy, gravity = 0, angle = 0, spin = 0 } = initialize(i, random);
    if (![x, y, vx, vy, gravity, angle, spin].every(Number.isFinite)) throw new RangeError("Invalid particle");
    return { x, y, vx, vy, gravity, angle, spin, offset: Math.floor(i * lifetime / count) };
  });
  const slots = sources.map(() => ({ x: 0, y: 0, rotation: 0, progress: 0 }));
  return {
    count,
    sample(tick: number): readonly Readonly<Particle>[] {
      if (!Number.isSafeInteger(tick) || tick < 0) throw new RangeError("Invalid particle tick");
      for (let i = 0; i < count; i++) {
        const s = sources[i]!, p = slots[i]!;
        const t = mode === "stream" ? (tick % lifetime + s.offset) % lifetime : Math.min(tick, lifetime);
        p.x = s.x + s.vx * t;
        p.y = s.y + s.vy * t + s.gravity * t * t / 2;
        p.rotation = s.angle + s.spin * t;
        p.progress = t / lifetime;
      }
      return slots;
    },
  };
}
