import { clamp, EventBus, Game, seededRandom, Signal, type Module } from "../../src/index.ts";

export const HZ = 60;
export const ROUTE_LENGTH = 20;
export const BOAT_Y = 490;
export const SPEED = 3;
const INTERVAL = 68;
const GAP = SPEED * INTERVAL;
export type Lane = 0 | 1 | 2;
export type Phase = "sailing" | "arrived" | "sunk";

export interface Gate {
  y: number;
  mail: Lane;
  reef: Lane;
  collected?: boolean;
}

export interface Voyage {
  tick: number;
  lane: Lane;
  x: number;
  lives: number;
  score: Signal<number>;
  passed: number;
  phase: Phase;
  gates: Gate[];
}

export const laneX = (lane: number) => 90 + lane * 110;

/** 创建可独立回放的航程。所有位置使用 400 × 640 逻辑坐标，不读取屏幕或渲染器状态。 */
export async function createVoyage(seed: number) {
  const random = seededRandom(seed);
  const state: Voyage = {
    tick: 0, lane: 1, x: laneX(1), lives: 3, score: new Signal(0),
    passed: 0, phase: "sailing", gates: [],
  };
  const input = new EventBus<{ steer: Lane }>();
  const game = new Game({ input, state });
  type Services = typeof game.services;

  const course: Module<Services> = ({ clock, scope }) => {
    let created = 0;
    function spawn(y: number) {
      const mail = Math.floor(random() * 3) as Lane;
      // 从信件航道偏移一格或两格再取模，保证信件和暗礁永不重叠。
      const reef = ((mail + 1 + Math.floor(random() * 2)) % 3) as Lane;
      state.gates.push({ y, mail, reef });
      created++;
    }
    for (let i = 1; i <= 3; i++) spawn(BOAT_Y - GAP * i);
    const stop = clock.every(scope, INTERVAL, () => {
      // 调度器先于移动控制器执行。新航标本帧也会前进一次，出生时需多减一个 SPEED。
      spawn(BOAT_Y - GAP * 3 - SPEED);
      if (created === ROUTE_LENGTH) stop();
    });

    // 控制器按声明顺序执行：先移动船，再用移动后的位置判定接信和触礁。
    return [
      ({ services, scope }) => {
        services.input.on(scope, "steer", lane => { state.lane = lane; });
        return () => {
          const dx = laneX(state.lane) - state.x;
          state.x += clamp(dx, -10, 10);
        };
      },
      () => () => {
        state.tick++;
        for (const gate of state.gates) {
          gate.y += SPEED;
          // 只有从上方跨过船所在水平线的那一帧才结算，避免连续多帧重复计分。
          if (gate.y < BOAT_Y || gate.y - SPEED >= BOAT_Y) continue;
          gate.collected = Math.abs(state.x - laneX(gate.mail)) < 44;
          if (gate.collected) state.score.value++;
          if (Math.abs(state.x - laneX(gate.reef)) < 44) state.lives--;
          state.passed++;
          if (!state.lives) state.phase = "sunk";
          else if (state.passed === ROUTE_LENGTH) state.phase = "arrived";
        }
        if (state.gates[0] && state.gates[0].y > 690) state.gates.shift();
      },
    ];
  };

  await game.replace({ modules: [course] });
  return {
    state,
    step(commands: readonly Lane[]) {
      if (state.phase !== "sailing") return;
      for (const lane of commands) input.emit("steer", lane);
      game.step(1 / HZ);
    },
    dispose: () => game.dispose(),
  };
}

export function result(state: Voyage) {
  return {
    phase: state.phase, ticks: state.tick, score: state.score.value,
    lives: state.lives, passed: state.passed,
  };
}
