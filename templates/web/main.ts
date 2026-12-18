// 项目入口负责连接平台与玩法。构建时 @renderer 只指向选中的后端，model.ts 无需了解引擎。
import { backend } from "@renderer";
import { FixedStep } from "../../src/index.ts";
import { attachSurface } from "../../web/canvas.ts";
import { newGame, rounds } from "./model.ts";
import { createScene } from "./scene.ts";

const surface = document.querySelector<HTMLElement>("#surface")!;
const status = document.querySelector("#status")!;
const score = document.querySelector("#score")!;
const scene = createScene();
const renderer = await backend.mount(surface, scene).catch(error => {
  status.textContent = `${backend.name} 初始化失败：${error}`;
  throw error;
});
document.querySelector("#engine")!.textContent = backend.name;
const clock = new FixedStep();
let game = newGame();

function choose(lane: number) {
  if (game.state.dropped === rounds) {
    // 换局只重建玩法状态，复用已有精灵和纹理，清掉上一局未满一帧的时间。
    clock.reset();
    game = newGame();
  }
  game.move(lane);
}

function key(event: KeyboardEvent) {
  if (event.key === " " || event.key === "Enter") {
    event.preventDefault();
    if (!event.repeat) choose(1);
    return;
  }
  if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
  event.preventDefault();
  choose(Math.max(0, Math.min(2, game.state.lane + (event.key === "ArrowLeft" ? -1 : 1))));
}
window.addEventListener("keydown", key);

const detach = attachSurface(surface, {
  width: scene.width, height: scene.height,
  resize: renderer.resize,
  pointer: x => choose(Math.min(2, Math.floor(x * 3 / scene.width))),
  suspend: () => clock.reset(),
  frame(dt) {
    const { state } = game;
    // 低帧率时可能执行多次逻辑更新，但每个显示帧只提交一次最新画面。
    clock.advance(dt, game.step);
    scene.sync(state);
    renderer.present();
    const count = `${state.caught} / ${rounds}`;
    if (score.textContent !== count) score.textContent = count;
    const hint = state.running ? `第 ${state.dropped + 1} 颗`
      : state.dropped === rounds ? `接住 ${state.caught} 颗 · 点击再来` : "点击航道开始";
    if (status.textContent !== hint) status.textContent = hint;
  },
});
window.addEventListener("pagehide", event => {
  // 浏览器可能缓存整个页面用于后退恢复，此时保留渲染器和输入绑定。
  if (event.persisted) return;
  window.removeEventListener("keydown", key);
  detach();
  renderer.dispose();
});
