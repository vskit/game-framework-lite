/// <reference types="vite/client" />
import { backend } from "@renderer";
import { saveSlot, Scope, type Replay } from "../../src/index.ts";
import { attachSurface } from "../../web/canvas.ts";
import { browserStorage, chimes, pageLifetime } from "../../web/platform.ts";
import { HEIGHT, HZ, result, WIDTH, type Direction } from "./model.ts";
import { createScene } from "./scene.ts";
import { createSession, demonstration } from "./session.ts";
import sky from "./art/sky.svg";
import island from "./art/island.svg";
import sprout from "./art/sprout.svg";
import star from "./art/star.svg";

const ui = (id: string) => document.getElementById(id)!;
const surface = ui("surface");
const board = ui("board");
const meters = ui("meters");
const starsLabel = ui("stars");
const start = ui("start") as HTMLButtonElement;
const scope = new Scope();
const sound = chimes({ jump: [440], star: [660, 880], fall: [330, 247, 165] });
scope.defer(sound.dispose);
const record = saveSlot(browserStorage, "sprout:best:1", raw =>
  typeof raw === "number" && Number.isSafeInteger(raw) && raw >= 0 ? raw : undefined);
let best = record.load(0);
let muted = false;
const bench = new URLSearchParams(location.search).has("bench") ? demonstration(2026) : undefined;
const intervals: number[] = [];
let session = createSession(2026, bench?.tape);
type Mode = "intro" | "ready" | "playing" | "paused" | "end";
let mode: Mode = bench ? "playing" : "intro";
let seed = 2026;
let idle = 0;

function refresh() {
  board.dataset.mode = mode;
  const intro = mode === "intro", ready = mode === "ready", playing = mode === "playing";
  const finished = mode === "end";
  ui("cover").hidden = !intro;
  ui("record").hidden = playing || ready;
  ui("best").textContent = String(best);
  ui("altitude").hidden = ui("loot").hidden = !playing && !ready;
  ui("directions").hidden = (!playing && !ready) || session.replaying;
  ui("pause").hidden = !playing || !!bench;
  ui("sound").hidden = !!bench;
  ui("guide").hidden = !ready && !(playing && session.replaying);
  ui("guide").textContent = ready ? "按住右半屏起跳 →" : bench ? "测量中" : "本局回放";
  ui("actions").hidden = playing || ready || !!bench;
  ui("hint").hidden = !intro;
  ui("replay").hidden = !finished;
  start.textContent = finished ? "再跳一次" : intro ? "开始跳跃" : "继续跳跃";
  ui("panel").hidden = !(finished || mode === "paused");
  if (!ui("panel").hidden) {
    const { height, stars, islands } = result(session.state);
    ui("title").textContent = !finished ? "已暂停" : session.replaying ? "回放结束" : `飞到了 ${height} 米！`;
    ui("detail").textContent = `${islands} 座浮岛 · ${stars} 颗星星`;
  }
}

function reset(tape?: Replay<Direction>) {
  if (!tape && mode === "end") seed++;
  session = createSession(seed, tape);
  mode = tape ? "playing" : "ready";
  refresh();
}

function toggle() {
  if (bench || start.disabled) return;
  sound.unlock();
  if (mode === "intro" || mode === "end") return reset();
  if (mode === "ready") return;
  clearInput();
  mode = mode === "paused" ? "playing" : "paused";
  session.pause(mode === "paused");
  refresh();
}

function suspend() {
  clearInput();
  if (mode !== "playing") return;
  session.pause(true);
  mode = "paused";
  refresh();
  if (bench) ui("detail").textContent = "测量中断，请刷新后保持前台";
}

// 同时按住两个方向时取最后按下的一个，松开后恢复仍按着的方向。
const held = new Map<string | number, Direction>();
function steer() {
  const direction = [...held.values()].at(-1) ?? 0;
  board.dataset.dir = String(direction);
  session.steer(direction);
}
function clearInput() {
  held.clear();
  steer();
}
function press(id: string | number, direction: Direction) {
  if (start.disabled || session.replaying || mode === "paused" || mode === "end") return;
  if (mode === "intro" || mode === "ready") {
    sound.unlock();
    mode = "playing";
    refresh();
  }
  held.set(id, direction);
  steer();
}
function bind() {
  const events = new AbortController();
  const options = { signal: events.signal };
  scope.defer(() => events.abort());
  start.addEventListener("click", toggle, options);
  ui("pause").addEventListener("click", toggle, options);
  ui("replay").addEventListener("click", () => reset(session.recording()), options);
  ui("sound").addEventListener("click", () => {
    muted = !muted;
    ui("sound").setAttribute("aria-pressed", String(!muted));
    if (!muted) { sound.unlock(); sound.play("jump"); }
  }, options);
  window.addEventListener("keydown", event => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const key = event.code;
    if (key === "Space" || key === "Escape") {
      event.preventDefault();
      if (!event.repeat && (key === "Space" || mode === "playing" || mode === "paused")) toggle();
    } else if (["ArrowLeft", "ArrowRight", "KeyA", "KeyD"].includes(key)) {
      event.preventDefault();
      if (!event.repeat) press(key, key === "KeyA" || key === "ArrowLeft" ? -1 : 1);
    }
  }, options);
  window.addEventListener("keyup", e => { if (held.delete(e.code)) steer(); }, options);
  window.addEventListener("blur", suspend, options);
  const side = (e: PointerEvent) => {
    const rect = surface.getBoundingClientRect();
    return e.clientX < rect.left + rect.width / 2 ? -1 : 1;
  };
  surface.addEventListener("pointerdown", e => {
    if (e.button !== 0 || mode === "intro") return;
    surface.setPointerCapture(e.pointerId);
    press(e.pointerId, side(e));
  }, options);
  surface.addEventListener("pointermove", e => {
    if (held.has(e.pointerId) && held.get(e.pointerId) !== side(e)) press(e.pointerId, side(e));
  }, options);
  // Pointer capture 在松开、系统取消或拖出屏幕后解除，避免角色一直向一边移动。
  surface.addEventListener("lostpointercapture", e => { if (held.delete(e.pointerId)) steer(); }, options);
}

function advance(elapsed: number) {
  const { state } = session;
  const { stars, landed } = state;
  if (bench && state.tick >= 80) intervals.push(elapsed * 1000);
  session.frame(bench ? 4 / HZ : elapsed);
  if (!bench && !muted) {
    if (state.over) sound.play("fall");
    else if (state.landed !== landed) sound.play(stars !== state.stars ? "star" : "jump");
  }
  if (!session.done()) return;
  clearInput();
  const actual = result(state);
  if (!session.replaying && actual.height > best) {
    best = actual.height;
    record.save(best);
  }
  mode = "end";
  refresh();
  if (bench) {
    intervals.sort((a, b) => a - b);
    const p95 = intervals[Math.ceil(intervals.length * 0.95) - 1]!.toFixed(2);
    const matched = JSON.stringify(actual) === JSON.stringify(bench.expected);
    surface.dataset.benchmark = JSON.stringify({ ...actual, matched, frames: intervals.length, p95 });
    ui("detail").textContent = `${matched ? "回放一致" : "回放不一致"} · P95 ${p95} ms`;
  }
}

/** 每份 SVG 只栅格化一次，三个后端拿到相同的离屏画布，无需引擎专用素材。 */
async function load(url: string) {
  const image = new Image();
  image.src = url;
  await image.decode();
  const canvas = document.createElement("canvas");
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  canvas.getContext("2d")!.drawImage(image, 0, 0);
  scope.defer(() => { canvas.width = canvas.height = 0; });
  return canvas;
}

async function mount() {
  scope.defer(pageLifetime(suspend, () => scope.dispose()));
  const [background, hero, pad, pickup] = await Promise.all([load(sky), load(sprout), load(island), load(star)]);
  if (scope.closed) return;
  const scene = createScene({ sky: background, sprout: hero, island: pad, star: pickup });
  const renderer = await backend.mount(surface, scene.stage);
  scope.defer(() => renderer.dispose());
  if (scope.closed) return;
  surface.dataset.renderer = backend.name;
  start.disabled = false;
  refresh();
  bind();
  // 暂停和结算时没有动画；仅在切换状态或画布尺寸变化时重新提交静止画面。
  let painted: Mode | undefined;
  scope.defer(attachSurface(surface, {
    width: WIDTH, height: HEIGHT, suspend,
    resize(w, h) {
      renderer.resize(w, h);
      painted = undefined;
    },
    frame(elapsed) {
      if (mode === painted && mode !== "playing" && mode !== "intro") return;
      if (mode === "intro") idle += elapsed;
      if (mode === "playing") advance(elapsed);
      const state = session.state;
      const height = String(Math.floor(state.peak / 10));
      const count = String(state.stars);
      if (meters.textContent !== height) meters.textContent = height;
      if (starsLabel.textContent !== count) starsLabel.textContent = count;
      scene.sync(state, mode === "intro" ? idle : undefined);
      renderer.present();
      painted = mode;
    },
  }));
}

mount().catch(error => {
  scope.dispose();
  ui("actions").hidden = ui("cover").hidden = true;
  ui("panel").hidden = false;
  ui("title").textContent = `${backend.name} 启动失败`;
  ui("detail").textContent = String(error);
});
