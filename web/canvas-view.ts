import type { Backend } from "./sprites.ts";

export const backend: Backend = {
  name: "Canvas 2D",
  async mount(root, stage) {
    const canvas = root.ownerDocument.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas 2D unavailable");
    root.append(canvas);
    return {
      canvas,
      resize(width, height) {
        canvas.width = width;
        canvas.height = height;
        ctx.setTransform(width / stage.width, 0, 0, height / stage.height, 0, 0);
      },
      present() {
        ctx.clearRect(0, 0, stage.width, stage.height);
        for (const sprite of stage.sprites) {
          if (!sprite.visible) continue;
          ctx.save();
          ctx.translate(sprite.x, sprite.y);
          ctx.rotate(sprite.rotation);
          const { image, width, height, region } = sprite;
          ctx.globalAlpha = sprite.opacity ?? 1;
          if (region) {
            ctx.drawImage(image, region.x, region.y, region.width, region.height, -width / 2, -height / 2, width, height);
          } else ctx.drawImage(image, -width / 2, -height / 2, width, height);
          ctx.restore();
        }
      },
      dispose() { canvas.remove(); },
    };
  },
};
