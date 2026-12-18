import { Container, Sprite, Texture, WebGLRenderer } from "pixi.js";
import type { Backend } from "./sprites.ts";

export const backend: Backend = {
  name: "PixiJS",
  async mount(root, stage) {
    const canvas = document.createElement("canvas");
    const renderer = new WebGLRenderer();
    await renderer.init({ canvas, width: stage.width, height: stage.height, resolution: 1 });
    const layer = new Container();
    const textures = new Map<HTMLCanvasElement, Texture>();
    const nodes = stage.sprites.map(item => {
      let texture = textures.get(item.image);
      if (!texture) {
        texture = Texture.from(item.image, true);
        textures.set(item.image, texture);
      }
      const node = new Sprite(texture);
      node.anchor.set(0.5);
      node.width = item.width;
      node.height = item.height;
      return layer.addChild(node);
    });
    root.append(canvas);
    return {
      canvas,
      resize(width, height) {
        renderer.resize(width, height);
        layer.scale.set(width / stage.width, height / stage.height);
      },
      present() {
        stage.sprites.forEach((item, index) => {
          const node = nodes[index]!;
          node.visible = item.visible;
          node.position.set(item.x, item.y);
          node.rotation = item.rotation;
        });
        renderer.render(layer);
      },
      dispose() {
        layer.destroy({ children: true });
        for (const texture of textures.values()) texture.destroy(true);
        renderer.destroy();
        canvas.remove();
      },
    };
  },
};
