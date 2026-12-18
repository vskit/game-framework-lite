import { Scope } from "../../src/index.ts";
import { openRecording, recording, snapshot, type Request } from "./debug.ts";
import { gateY } from "./level.ts";
import { GATE_HALF, HEIGHT, RADIUS, ROCK_HEIGHT, ROCK_WIDTH, WIDTH, type Climb } from "./model.ts";
import type { session } from "./session.ts";
import "./inspector.css";

type Live = Awaited<ReturnType<typeof session>>;
type Cursor = Awaited<ReturnType<typeof openRecording>>;
const status = {
  ready: "等待起跳", flying: "飞行中", won: "已化龙", lost: "失败",
  bank: "撞岸", stone: "撞石", fall: "落水", miss: "错过龙门",
};

function hitboxes(ctx: CanvasRenderingContext2D, state: Climb) {
  const { camera, fish } = state;
  ctx.clearRect(0, 0, WIDTH, HEIGHT);
  ctx.lineWidth = 3;
  ctx.strokeStyle = "#ffe27a";
  state.stones.forEach(({ data }) => {
    const p = camera.project(data);
    ctx.strokeRect(p.x - ROCK_WIDTH / 2, p.y - ROCK_HEIGHT / 2, ROCK_WIDTH, ROCK_HEIGHT);
  });
  const gate = camera.project({ x: 0, y: gateY(state.level) });
  ctx.fillStyle = "#c5ff89";
  ctx.fillRect(gate.x - GATE_HALF, gate.y - 2, 2 * GATE_HALF, 4);
  const p = camera.project(fish);
  ctx.strokeStyle = "#ff2252";
  ctx.beginPath();
  ctx.arc(p.x, p.y, RADIUS, 0, Math.PI * 2);
  ctx.stroke();
}

/** Loaded only by Vite dev servers. Inspection runs in a second, silent world. */
export function mountInspector(owner: Scope, live: () => Live, redraw: () => void) {
  const scope = owner.child();
  const panel = document.createElement("section");
  panel.id = "lab";
  panel.innerHTML = `
    <small>跃龙门 · 调试台</small>
    <h2></h2>
    <output></output>
    <input type="range" min="0" step="1" aria-label="录像进度">
    <nav>
      <button id="prev">上一帧</button><button id="next">下一帧</button>
      <button id="capture" class="primary">检查本局</button>
    </nav>
    <label><input type="checkbox" checked> 显示碰撞范围</label>
    <nav>
      <button id="download">导出录像</button><button id="upload">导入录像</button>
      <input type="file" accept=".json" hidden>
    </nav>
    <div role="status"></div>`;
  const board = document.querySelector<HTMLElement>(".board")!;
  board.before(panel);
  const overlay = document.createElement("canvas");
  overlay.width = WIDTH;
  overlay.height = HEIGHT;
  overlay.id = "hitboxes";
  board.append(overlay);
  const ctx = overlay.getContext("2d")!;
  const title = panel.querySelector("h2")!;
  const text = panel.querySelector("output")!;
  const message = panel.querySelector<HTMLElement>("[role=status]")!;
  const slider = panel.querySelector<HTMLInputElement>("[type=range]")!;
  const file = panel.querySelector<HTMLInputElement>("[type=file]")!;
  const boxes = panel.querySelector<HTMLInputElement>("[type=checkbox]")!;
  const button = (id: string) => panel.querySelector<HTMLButtonElement>(`#${id}`)!;
  const prev = button("prev"), next = button("next"), capture = button("capture");
  let cursor: Cursor | undefined;
  let busy = false;
  let last = "";
  const current = () => cursor?.state ?? live().state;
  const exportFile = () => cursor?.file ?? recording(live().state.level, live().tape());

  function update() {
    const state = current();
    const { tick, passed, fish, camera, level, phase, reason } = state;
    const seed = cursor?.file.tape.seed ?? live().seed;
    const end = cursor?.file.tape.ticks ?? tick;
    const mode = cursor ? "检查" : live().paused ? "暂停" : live().replaying ? "回放" : "实玩";
    const key = `${mode}:${seed}:${tick}:${phase}:${end}`;
    if (last === key) return;
    last = key;
    board.classList.toggle("inspecting", !!cursor);
    title.textContent = `${mode} · 第 ${tick} 帧`;
    text.textContent = [
      `种子 ${seed}   ${passed}/${level.rows.length}   ${status[reason ?? phase]}`,
      `位置 ${fish.x.toFixed(1)}, ${fish.y.toFixed(1)}`,
      `速度 ${fish.vx.toFixed(1)}, ${fish.vy.toFixed(1)}`,
      `镜头 ${camera.center.y.toFixed(1)}   龙门 ${gateY(level)}`,
    ].join("\n");
    slider.max = String(end);
    slider.value = String(tick);
    slider.disabled = !cursor;
    prev.disabled = !cursor || !tick;
    next.disabled = !cursor || tick === end;
    capture.textContent = cursor ? "返回实玩" : "检查本局";
    hitboxes(ctx, state);
  }

  // Serialize swaps and seeks: a rejected import leaves the current view intact.
  async function change<T>(action: () => Promise<T>) {
    if (busy || scope.closed) throw new Error("Inspector unavailable");
    busy = true;
    message.textContent = "";
    try {
      const result = await action();
      if (!scope.closed) {
        last = "";
        redraw();
      }
      return result;
    } finally {
      busy = false;
    }
  }

  function load(raw: unknown, tick?: number) {
    return change(async () => {
      const incoming = await openRecording(raw);
      try {
        const result = await incoming.request({ op: "seek", tick: tick ?? incoming.file.tape.ticks });
        if (scope.closed) throw new Error("Inspector disposed");
        cursor?.dispose();
        cursor = incoming;
        return result;
      } catch (error) {
        incoming.dispose();
        throw error;
      }
    });
  }
  const api = {
    load,
    capture: () => load(recording(live().state.level, live().tape()), live().state.tick),
    export: () => structuredClone(exportFile()),
    resume: () => change(async () => { cursor?.dispose(); cursor = undefined; }),
    async request(command: Request) {
      if (command.op === "inspect") return snapshot(current());
      const source = cursor;
      if (!source) throw new Error("Capture or load a replay first");
      return change(() => source.request(command));
    },
  };
  function handle(error: unknown) {
    message.textContent = error instanceof Error ? error.message : String(error);
  }
  capture.onclick = () => { (cursor ? api.resume() : api.capture()).catch(handle); };
  prev.onclick = () => { api.request({ op: "seek", tick: current().tick - 1 }).catch(handle); };
  next.onclick = () => { api.request({ op: "step" }).catch(handle); };
  slider.onchange = () => { api.request({ op: "seek", tick: Number(slider.value) }).catch(handle); };
  boxes.onchange = () => { overlay.hidden = !boxes.checked; };
  button("upload").onclick = () => file.click();
  file.onchange = async () => {
    const selected = file.files?.[0];
    file.value = "";
    if (!selected) return;
    try {
      if (selected.size > 8 * 1024 * 1024) throw new Error("录像不能超过 8 MiB");
      await load(JSON.parse(await selected.text()));
    } catch (error) { handle(error); }
  };
  button("download").onclick = () => {
    const data = exportFile();
    const link = document.createElement("a");
    link.download = `dragon-${data.tape.seed}-${data.tape.ticks}.json`;
    link.href = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: "application/json" }));
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  };
  const host = window as Window & { dragonLab?: typeof api };
  host.dragonLab = api;
  document.body.classList.add("debugging");
  scope.defer(() => {
    delete host.dragonLab;
    cursor?.dispose();
    overlay.remove();
    panel.remove();
    document.body.classList.remove("debugging");
    board.classList.remove("inspecting");
  });
  return {
    get locked() { return busy || !!cursor; },
    get state() { return cursor?.state; },
    update,
    owns: (target: EventTarget | null) => target instanceof Node && panel.contains(target),
  };
}
