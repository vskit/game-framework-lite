import { AssetManager, FixedStep, Panels, Scheduler, Scope, tween, type Replay } from "../../src/index.ts";
import { attachSurface } from "../../web/canvas.ts";
import { backend } from "@renderer";
import { HZ, result, ROUTE_LENGTH, type Lane } from "./model.ts";
import { recordRoute } from "./route.ts";
import { illustrations } from "./paint.ts";
import { createScene } from "./scene.ts";
import { createPilot } from "./pilot.ts";

const surface = document.querySelector<HTMLElement>("#surface")!;
const toggle = document.querySelector<HTMLButtonElement>("#toggle")!;
const replay = document.querySelector<HTMLButtonElement>("#replay")!;
const fresh = document.querySelector<HTMLButtonElement>("#fresh")!;
const banner = document.querySelector<HTMLElement>("#banner")!;
const score = document.querySelector("#score")!;
const lives = document.querySelector("#lives")!;
const route = document.querySelector("#seed")!;
const progress = document.querySelector("progress")!;
const count = document.querySelector("#progress")!;
const scope = new Scope();
const art = new AssetManager(illustrations, assets => {
  for (const { image } of Object.values(assets)) image.width = image.height = 0;
});
const scene = createScene(await art.acquire(scope, "tide"));
document.title += ` · ${backend.name}`;
const renderer = await backend.mount(surface, scene.stage).catch(error => {
  scope.dispose();
  banner.hidden = false;
  banner.textContent = `${backend.name} 初始化失败：${String(error)}`;
  toggle.disabled = fresh.disabled = true;
  throw error;
});
scope.defer(renderer.dispose);
surface.dataset.renderer = backend.name;
let seed = 2026;
const benchmark = new URLSearchParams(location.search).has("bench") ? await recordRoute(seed) : null;
const intervals: number[] = [];
let pilot = await createPilot(seed, benchmark?.recording);
let session = scope.child();
let idle = 0;
const uiClock = new Scheduler();
const uiFrames = new FixedStep();
let panels = new Panels<"banner">(session);

function refresh() {
  const { phase, passed, lives: health, score } = pilot.state;
  const finished = phase !== "sailing";
  const mode = pilot.replaying ? "回放" : "航线";
  route.textContent = `${mode} #${seed}`;
  lives.textContent = "♥".repeat(health) + "♡".repeat(3 - health);
  count.textContent = `${passed} / ${ROUTE_LENGTH}`;
  progress.value = passed;
  toggle.textContent = finished ? "同航线再来" : !pilot.started ? "开始航行" : pilot.paused ? "继续航行" : "暂停航行";
  replay.disabled = !!benchmark || !finished;
  toggle.disabled = fresh.disabled = !!benchmark;
  if (!finished && !pilot.paused) {
    panels.close("banner");
    return;
  }
  panels.open("banner", panel => {
    const status = phase === "arrived" ? "顺利抵港" : "触礁沉船";
    banner.textContent = finished ? `${status} · 收到 ${score.value} 封信` : "已暂停";
    banner.hidden = false;
    panel.scope.defer(() => { banner.hidden = true; });
    tween(uiClock, panel.scope, {
      from: 0, to: 1, steps: 10, ease: t => 1 - (1 - t) ** 3,
      write: t => {
        banner.style.opacity = String(t);
        banner.style.transform = `translateY(${12 * (1 - t)}px)`;
      },
    });
  });
}

function bind() {
  session.defer(pilot.dispose);
  pilot.state.score.subscribe(session, value => {
    score.textContent = String(value).padStart(2, "0");
  });
  refresh();
}
bind();

async function reset(next: number, recording?: Replay<Lane>) {
  const owner = scope.child();
  session.dispose();
  session = owner;
  const loaded = await createPilot(next, recording);
  if (owner.closed) {
    loaded.dispose();
    return;
  }
  seed = next;
  pilot = loaded;
  panels = new Panels(session);
  idle = 0;
  if (!recording) pilot.toggle();
  bind();
}

function switchMode() {
  if (benchmark) return;
  if (pilot.state.phase !== "sailing") void reset(seed);
  else {
    pilot.toggle();
    refresh();
  }
}

function steer(lane: Lane) {
  pilot.steer(lane);
  refresh();
}

const events = new AbortController();
const options = { signal: events.signal };
scope.defer(() => events.abort());
toggle.addEventListener("click", switchMode, options);
fresh.addEventListener("click", () => void reset(seed + 1), options);
replay.addEventListener("click", () => void reset(seed, pilot.recording()), options);
window.addEventListener("keydown", e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code === "Space") {
    e.preventDefault();
    if (!e.repeat) switchMode();
  } else if (e.code === "ArrowLeft" || e.code === "ArrowRight") {
    e.preventDefault();
    const delta = e.code === "ArrowLeft" ? -1 : 1;
    steer(Math.min(2, Math.max(0, pilot.target + delta)) as Lane);
  }
}, options);

scope.defer(attachSurface(surface, {
  width: scene.stage.width,
  height: scene.stage.height,
  resize: renderer.resize,
  pointer(x) { steer(x < 145 ? 0 : x < 255 ? 1 : 2); },
  suspend() {
    if (benchmark && pilot.state.phase === "sailing") {
      if (!pilot.paused) pilot.toggle();
      banner.hidden = false;
      banner.textContent = "测量中断，请刷新后保持前台";
      return;
    }
    if (pilot.started && !pilot.paused && pilot.state.phase === "sailing") switchMode();
  },
  frame(elapsed) {
    if (benchmark && (pilot.paused || surface.dataset.benchmark)) return;
    const passed = pilot.state.passed;
    if (!pilot.started) idle += elapsed * 60;
    // Benchmark advances exactly four logical ticks per presented frame.
    if (benchmark && pilot.state.tick >= 80) intervals.push(elapsed * 1000);
    pilot.frame(benchmark ? 4 / HZ : elapsed);
    uiFrames.advance(elapsed, () => uiClock.step());
    if (pilot.state.passed !== passed) refresh();
    scene.sync(pilot.state, idle);
    renderer.present();
    if (benchmark && pilot.state.phase !== "sailing") {
      const actual = result(pilot.state);
      const matched = JSON.stringify(actual) === JSON.stringify(benchmark.expected);
      intervals.sort((a, b) => a - b);
      const p95 = intervals[Math.ceil(intervals.length * 0.95) - 1]!.toFixed(2);
      surface.dataset.benchmark = JSON.stringify({ ...actual, matched, frames: intervals.length, p95 });
      panels.close("banner");
      banner.hidden = false;
      banner.style.cssText = "";
      banner.textContent = `${matched ? "回放一致" : "回放不一致"} · P95 ${p95} ms`;
    }
  },
}));
window.addEventListener("pagehide", event => {
  if (!event.persisted) scope.dispose();
}, options);
