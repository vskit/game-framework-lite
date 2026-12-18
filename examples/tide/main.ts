import { Scope, type Replay } from "../../src/index.ts";
import { attachSurface } from "../../web/canvas.ts";
import { backend } from "@renderer";
import { ROUTE_LENGTH, type Lane } from "./model.ts";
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
const scene = createScene(illustrations());
document.title += ` · ${backend.name}`;
const renderer = await backend.mount(surface, scene.stage).catch(error => {
  banner.hidden = false;
  banner.textContent = `${backend.name} 初始化失败：${String(error)}`;
  toggle.disabled = fresh.disabled = true;
  throw error;
});
scope.defer(renderer.dispose);
surface.dataset.renderer = backend.name;
let seed = 2026;
let pilot = await createPilot(seed);
let session = scope.child();
let idle = 0;

function refresh() {
  const { phase, passed, lives: health, score } = pilot.state;
  const finished = phase !== "sailing";
  const mode = pilot.replaying ? "回放" : "航线";
  route.textContent = `${mode} #${seed}`;
  lives.textContent = "♥".repeat(health) + "♡".repeat(3 - health);
  count.textContent = `${passed} / ${ROUTE_LENGTH}`;
  progress.value = passed;
  toggle.textContent = finished ? "同航线再来" : !pilot.started ? "开始航行" : pilot.paused ? "继续航行" : "暂停航行";
  replay.disabled = !finished;
  banner.hidden = !finished && !pilot.paused;
  const status = phase === "arrived" ? "顺利抵港" : "触礁沉船";
  banner.textContent = finished ? `${status} · 收到 ${score.value} 封信` : "已暂停";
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
  idle = 0;
  if (!recording) pilot.toggle();
  bind();
}

function switchMode() {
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

scope.defer(attachSurface(renderer.canvas, {
  width: scene.stage.width,
  height: scene.stage.height,
  resize: renderer.resize,
  pointer(x) { steer(x < 145 ? 0 : x < 255 ? 1 : 2); },
  suspend() {
    if (pilot.started && !pilot.paused && pilot.state.phase === "sailing") switchMode();
  },
  frame(elapsed) {
    const passed = pilot.state.passed;
    if (!pilot.started) idle += elapsed * 60;
    pilot.frame(elapsed);
    if (pilot.state.passed !== passed) refresh();
    scene.sync(pilot.state, idle);
    renderer.present();
  },
}));
window.addEventListener("pagehide", event => {
  if (!event.persisted) scope.dispose();
}, options);
