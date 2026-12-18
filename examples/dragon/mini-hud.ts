import type { Ink } from "../../mini/api.ts";
import { ROWS, WIDTH } from "./model.ts";
import { reasons, viewOf, type Run } from "./player.ts";

export type Action = "sound" | "demo" | "pause" | "resume" | "revive" | "restart" | "replay" | "fresh";
interface Button {
  action: Action;
  text: string;
  x: number;
  y: number;
  width: number;
  primary?: boolean;
}

const gold = "#ffdfa0", ivory = "#fff6dd", ink = "#082e35";
const height = 88;

function label(ctx: Ink, text: string, x: number, y: number, size: number, color = ivory) {
  ctx.font = `${size}px sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function box(ctx: Ink, x: number, y: number, w: number, h: number, fill = ink) {
  ctx.fillStyle = gold;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fill;
  ctx.fillRect(x + 2, y + 2, w - 4, h - 4);
}

export function message(ctx: Ink, title: string, detail: string) {
  label(ctx, title, 400, 710, 68, gold);
  label(ctx, detail, 400, 820, 30);
}

/** Draw and hit-test the very same logical rectangles. No invisible DOM layer. */
export function hud() {
  const buttons: Button[] = [];
  function draw(ctx: Ink, run: Run, profile: { best: number; sound: boolean }) {
    const { passed, reason, jumps, revives } = run.state;
    const view = viewOf(run);
    buttons.length = 0;
    ctx.fillStyle = "rgba(4,37,44,0.84)";
    ctx.fillRect(0, 0, WIDTH, 130);
    label(ctx, `${passed} / ${ROWS}`, 114, 46, 48, gold);
    label(ctx, `最佳 ${profile.best}`, 114, 97, 28);
    buttons.push({ action: "sound", text: profile.sound ? "声音开" : "声音关", x: 428, y: 21, width: 164 });
    if (view === "ready") {
      buttons.push({ action: "demo", text: "示范", x: 610, y: 21, width: 164 });
      label(ctx, "跃 龙 门", 403, 335, 100, ink);
      label(ctx, "跃 龙 门", 400, 330, 100);
      label(ctx, `逆流越过 ${ROWS} 道乱石`, 400, 445, 35);
      label(ctx, passed === ROWS ? "对准龙门正中，最后一跃" : "连续点按左右两侧，向上跳跃", 400, 1310, 36);
      label(ctx, "↖ 左跃", 188, 1460, 46, gold);
      label(ctx, "右跃 ↗", 612, 1460, 46, gold);
    } else if (view === "playing") {
      buttons.push({ action: "pause", text: "暂停", x: 610, y: 21, width: 164 });
      if (run.replaying) {
        label(ctx, "回放中", 313, 65, 31, gold);
        buttons.push({ action: "restart", text: "退出回放", x: 280, y: 1450, width: 240 });
      }
    } else {
      box(ctx, 54, 1050, 692, 464);
      const result = reason ? reasons[reason] : "跃门化龙";
      label(ctx, run.paused ? "已暂停" : run.replaying ? `回放 · ${result}` : result, 400, 1122, 56, gold);
      label(ctx, `越过 ${passed} 道 · 跳跃 ${jumps} 次 · 复活 ${revives} 次`, 400, 1207, 30);
      const choices: [Action, string][] = [];
      if (view === "paused") choices.push(["resume", "继续"]);
      if (view === "lost") choices.push(["revive", "原关复活"]);
      choices.push(["restart", run.replaying ? "自己挑战" : "重新开始"]);
      if (!run.paused) choices.push(["replay", "回放本局"]);
      choices.push(["fresh", "换条水道"]);
      choices.forEach(([action, text], i) => {
        const wide = i === 2 && choices.length === 3;
        buttons.push({ action, text, x: 94 + i % 2 * 316, y: 1260 + Math.floor(i / 2) * 110,
          width: wide ? 612 : 296, primary: i === 0 });
      });
    }
    for (const b of buttons) {
      box(ctx, b.x, b.y, b.width, height, b.primary ? gold : "#103f46");
      label(ctx, b.text, b.x + b.width / 2, b.y + height / 2, 34, b.primary ? ink : ivory);
    }
  }
  function hit(x: number, y: number) {
    return buttons.find(b => x >= b.x && x < b.x + b.width && y >= b.y && y < b.y + height)?.action;
  }
  return { draw, hit };
}
