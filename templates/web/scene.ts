import { seededRandom } from "../../src/index.ts";
import type { Sprite2D } from "../../web/sprites.ts";
import { rounds, ticksPerStar, type newGame } from "./model.ts";

/** 启动时用离屏画布生成贴图，三个后端共享这份输入；逐帧同步不重绘贴图。 */
function sprite(width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void): Sprite2D {
  const image = document.createElement("canvas");
  image.width = width;
  image.height = height;
  draw(image.getContext("2d")!);
  return { image, width, height, x: 180, y: 240, rotation: 0, visible: true };
}

export function createScene() {
  const sky = sprite(360, 480, ctx => {
    const colors = ctx.createLinearGradient(0, 0, 0, 480);
    colors.addColorStop(0, "#102044");
    colors.addColorStop(0.8, "#48578c");
    colors.addColorStop(1, "#ea9c93");
    ctx.fillStyle = colors;
    ctx.fillRect(0, 0, 360, 480);
    // 背景与玩法使用不同随机序列，调整星空密度不会改变下一颗星的落点。
    const random = seededRandom(42);
    ctx.fillStyle = "#fff4d493";
    for (let i = 0; i < 90; i++) ctx.fillRect(random() * 360, random() * 390, 1.5, 1.5);
    ctx.fillStyle = "#fff4d428";
    for (const x of [120, 240]) ctx.fillRect(x, 0, 1, 480);
    ctx.fillStyle = "#14294d";
    ctx.fillRect(0, 438, 360, 42);
    ctx.fillStyle = "#f7cba375";
    for (let i = 0; i < 35; i++) ctx.fillRect(random() * 360, 440 + random() * 40, 16, 1);
  });
  const star = sprite(64, 64, ctx => {
    ctx.translate(32, 32);
    ctx.shadowBlur = 12;
    ctx.shadowColor = "#ffc356";
    ctx.fillStyle = "#ffe59a";
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      ctx.lineTo(0, -21);
      ctx.quadraticCurveTo(3, -3, 21, 0);
      ctx.rotate(Math.PI / 2);
    }
    ctx.fill();
  });
  const boat = sprite(90, 44, ctx => {
    ctx.fillStyle = "#fff1c9";
    ctx.beginPath();
    ctx.moveTo(4, 15);
    ctx.lineTo(86, 15);
    ctx.lineTo(66, 38);
    ctx.lineTo(24, 38);
    ctx.fill();
    ctx.fillStyle = "#eb785c";
    ctx.fillRect(4, 12, 82, 6);
  });
  boat.y = 428;
  // 只读取玩法状态，把航道编号转换为中心坐标。得分与碰撞不依赖这里的显示位置。
  function sync(state: ReturnType<typeof newGame>["state"]) {
    boat.x = 60 + state.lane * 120;
    star.visible = state.dropped < rounds;
    star.x = 60 + state.star * 120;
    star.y = 44 + 374 * state.tick / ticksPerStar;
    star.rotation = Math.PI * state.tick / ticksPerStar;
  }
  return { width: 360, height: 480, sprites: [sky, star, boat], sync };
}
