/// <reference types="vite/client" />
import { backend } from "@renderer";
import { FixedStep, Scope, saveSlot, type AudioPort, type Replay } from "../../src/index.ts";
import { attachSurface } from "../../web/canvas.ts";
import { controls } from "../../web/controls.ts";
import { browserStorage, chimes, pageLifetime } from "../../web/platform.ts";
import { artwork } from "./art.ts";
import { HEIGHT, HZ, ROWS, WIDTH, summary, type Command, type Jump } from "./model.ts";
import { demonstration } from "./replay.ts";
import { createScene } from "./scene.ts";
import { session } from "./session.ts";
import { defaultLevel, MAX_ROWS } from "./level.ts";

const ui = (id: string) => document.getElementById(id)!;
const surface = ui("surface");
const scope = new Scope();
const bench = new URLSearchParams(location.search).has("bench");
const reasons = { bank: "撞上岸壁", fall: "跌入深潭", stone: "撞上岩石", miss: "错过龙门正中" };
const classic = defaultLevel.gap === 600 && defaultLevel.gateOffset === 500 &&
  ROWS === 7 && defaultLevel.rows.every(row => row === null);
const slot = saveSlot(browserStorage, classic ? "dragon:v1" : `dragon:v1:${JSON.stringify(defaultLevel)}`, raw => {
  if (!raw || typeof raw !== "object" || !("best" in raw) || !("sound" in raw)) return;
  const { best, sound } = raw;
  if (typeof best === "number" && Number.isInteger(best) && best >= 0 && best <= ROWS &&
    typeof sound === "boolean") return { best, sound };
});
const profile = slot.load({ best: 0, sound: true });
const audio: AudioPort<"jump" | "pass" | "won" | "lost"> = chimes({
  jump: [660], pass: [784, 988], won: [523, 659, 784, 1047, 1319], lost: [330, 247, 165],
});
scope.defer(audio.dispose);

async function start() {
  ui("rows").textContent = String(ROWS);
  const inspector = import.meta.env.DEV && !bench && new URLSearchParams(location.search).has("debug")
    ? await import("./inspector.ts") : undefined;
  const scene = createScene(await artwork(), inspector ? MAX_ROWS : ROWS);
  const renderer = await backend.mount(surface, scene.stage);
  scope.defer(renderer.dispose);
  surface.dataset.renderer = backend.name;
  document.title += ` · ${backend.name}`;
  const clock = new FixedStep(HZ);
  const course = bench ? await demonstration(2026) : undefined;
  let run = await session(2026, course);
  scope.defer(() => run.dispose());
  let changing = false;
  let time = 0;

  async function reset(seed: number, replay?: Replay<Command> | "demo") {
    if (changing || bench) return;
    changing = true;
    try {
      const next = await session(seed, replay === "demo" ? await demonstration(seed) : replay);
      if (scope.closed) return next.dispose();
      run.dispose();
      run = next;
      clock.reset();
      time = 0;
      refresh();
    } catch (error) {
      displayError(error);
    } finally {
      changing = false;
    }
  }

  function pause(value: boolean) {
    if (bench) return;
    run.pause(value);
    clock.reset();
    refresh();
    lab?.update();
  }
  function input(jump: Jump) {
    if (lab?.locked || changing || run.paused || run.replaying || run.finished) return;
    if (profile.sound) audio.unlock();
    run.input(jump);
  }

  type View = "ready" | "playing" | "lost" | "won" | "paused" | "replayEnd";
  const tools = controls<View>(ui("tools"), [
    { label: "示范", visible: v => v === "ready", run: () => reset(run.seed, "demo") },
    { label: () => profile.sound ? "声音开" : "声音关", run() {
      profile.sound = !profile.sound;
      slot.save(profile);
      if (profile.sound) { audio.unlock(); audio.play("jump"); }
      refresh();
    } },
    { label: "暂停", visible: v => v === "playing", run: () => pause(true) },
    { label: "退出回放", visible: v => v === "playing" && run.replaying, run: () => reset(run.seed) },
  ]);
  const actions = controls<View>(ui("actions"), [
    { label: "继续", className: "primary", visible: v => v === "paused", run: () => pause(false) },
    { label: "原关复活", className: "primary", visible: v => v === "lost", run: () => run.input("revive") },
    { label: () => run.replaying ? "自己挑战" : "重新开始", run: () => reset(run.seed) },
    { label: "回放本局", visible: v => v !== "paused", run: () => reset(run.seed, run.tape()) },
    { label: "换条水道", run: () => reset(crypto.getRandomValues(new Uint32Array(1))[0]!) },
  ]);
  scope.defer(tools.dispose);
  scope.defer(actions.dispose);

  function refresh() {
    const { phase, passed, jumps, revives, reason } = run.state;
    const view: View = run.paused ? "paused" : run.replaying ? run.finished ? "replayEnd" : "playing"
      : phase === "flying" ? "playing" : phase;
    ui("score").textContent = `${passed} / ${ROWS}`;
    ui("best").textContent = `最佳 ${profile.best}`;
    ui("engine").textContent = `${backend.name}  ·  水道 ${run.seed}`;
    ui("intro").hidden = view !== "ready";
    ui("instruction").textContent = passed === ROWS ? "对准龙门正中，最后一跃" : "连续点按左右两侧，向上跳跃";
    ui("replaying").hidden = !run.replaying || run.finished;
    ui("panel").hidden = view === "playing" || view === "ready";
    if (!ui("panel").hidden) {
      const result = reason ? reasons[reason] : "跃门化龙";
      ui("headline").textContent = run.paused ? "已暂停" : run.replaying ? `回放 · ${result}` : result;
      ui("detail").textContent = `越过 ${passed} 道 · 跳跃 ${jumps} 次 · 复活 ${revives} 次`;
    }
    tools.update(view);
    actions.update(view);
    ui("tools").hidden = ui("actions").hidden = bench;
    surface.dataset.phase = view;
  }

  function step() {
    const { phase, passed, jumps } = run.state;
    run.step();
    const state = run.state;
    if (!run.replaying && state.passed > profile.best) {
      profile.best = state.passed;
      slot.save(profile);
    }
    if (!run.replaying && profile.sound) {
      if (phase !== state.phase && (state.phase === "lost" || state.phase === "won")) audio.play(state.phase);
      else if (passed !== state.passed) audio.play("pass");
      else if (jumps !== state.jumps) audio.play("jump");
    }
    if (phase !== state.phase || passed !== state.passed) refresh();
  }

  const keyboard = (e: KeyboardEvent) => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.repeat || bench || lab?.locked || lab?.owns(e.target)) return;
    if (e.code === "Space" && e.target instanceof HTMLButtonElement && e.target.matches(":focus-visible")) return;
    if (e.code === "Space" || e.code === "Escape") pause(!run.paused);
    else if (e.code === "ArrowLeft" || e.code === "KeyA") input("left");
    else if (e.code === "ArrowRight" || e.code === "KeyD") input("right");
    else return;
    e.preventDefault();
  };
  window.addEventListener("keydown", keyboard);
  scope.defer(() => window.removeEventListener("keydown", keyboard));
  scope.defer(pageLifetime(() => pause(true), () => scope.dispose()));
  const durations: number[] = [];
  let frames = 0;
  refresh();
  const lab = inspector?.mountInspector(scope, () => run, draw);
  function draw() {
    const inspected = lab?.state;
    scene.sync(inspected ?? run.state, inspected ? inspected.tick / HZ : time);
    renderer.present();
    lab?.update();
  }
  scope.defer(attachSurface(surface, {
    width: WIDTH, height: HEIGHT,
    resize(width, height) {
      renderer.resize(width, height);
      // Resizing clears the backing buffer, even while the game is paused.
      draw();
    },
    pointer: x => input(x < WIDTH / 2 ? "left" : "right"),
    suspend: () => pause(true),
    frame(dt) {
      if (run.paused || changing || lab?.locked) return;
      time += Math.min(dt, 0.1);
      if (!course) clock.advance(dt, step);
      else if (!run.finished) {
        if (++frames > 20) durations.push(dt * 1000);
        for (let i = 0; i < 4 && !run.finished; i++) step();
        if (run.finished || frames >= Math.ceil(course.ticks / 4)) {
          const p95 = durations.sort((a, b) => a - b)[Math.ceil(durations.length * 0.95) - 1];
          const result = summary(run.state);
          const ok = result.phase === "won" && result.passed === ROWS && result.tick === course.ticks &&
            result.jumps === course.commands.length && result.revives === 0;
          surface.dataset.benchmark = JSON.stringify({ ...result, ok, p95 });
          if (!ok) throw new Error("Dragon replay diverged");
        }
      }
      draw();
    },
  }));
}

function displayError(error: unknown) {
  ui("panel").hidden = false;
  ui("headline").textContent = "加载失败";
  ui("detail").textContent = `${backend.name} · ${String(error)}`;
}

start().catch(error => {
  scope.dispose();
  displayError(error);
});
if (import.meta.hot) import.meta.hot.dispose(() => scope.dispose());
