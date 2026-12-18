import { Container, Rectangle, Sprite, Texture, WebGLRenderer } from "pixi.js";
import type { Backend } from "./sprites.ts";
import { textureCache } from "./regions.ts";

export const backend: Backend = {
  name: "PixiJS",
  async mount(root, stage) {
    const canvas = document.createElement("canvas");
    const renderer = new WebGLRenderer();
    await renderer.init({ canvas, width: stage.width, height: stage.height, resolution: 1 });
    const layer = new Container();
    const textures = textureCache<Texture>(
      image => Texture.from(image, true),
      (sheet, r) => new Texture({ source: sheet.source, frame: new Rectangle(r.x, r.y, r.width, r.height) }),
      (texture, ownsSource) => texture.destroy(ownsSource),
    );
    const nodes = stage.sprites.map(item => {
      const node = new Sprite(textures.get(item.image, item.region));
      node.anchor.set(0.5);
      node.width = item.width;
      node.height = item.height;
      return { node: layer.addChild(node), region: item.region };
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
          const binding = nodes[index]!;
          const { node } = binding;
          if (binding.region !== item.region) {
            node.texture = textures.get(item.image, item.region);
            node.width = item.width;
            node.height = item.height;
            binding.region = item.region;
          }
          node.alpha = item.opacity ?? 1;
          node.visible = item.visible;
          node.position.set(item.x, item.y);
          node.rotation = item.rotation;
        });
        renderer.render(layer);
      },
      dispose() {
        layer.destroy({ children: true });
        textures.dispose();
        renderer.destroy();
        canvas.remove();
      },
    };
  },
};
