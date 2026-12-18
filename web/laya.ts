import type { Backend } from "./sprites.ts";
import { textureCache } from "./regions.ts";

// Narrow boundary for the official, non-ESM LayaAir 3.3 Web scripts.
interface Texture { destroy(): void }
interface Bitmap extends Texture {
  setImageData(image: HTMLCanvasElement, premultiply: boolean, flip: boolean): void;
}
interface Sprite {
  texture: Texture;
  alpha: number;
  visible: boolean;
  rotation: number;
  size(width: number, height: number): void;
  pivot(x: number, y: number): void;
  pos(x: number, y: number): void;
  destroy(): void;
}
interface LayaRuntime {
  init(config: { designWidth: number; designHeight: number; scaleMode: string }): Promise<void>;
  stage: {
    addChild(sprite: Sprite): void;
    setScreenSize(width: number, height: number): void;
    screenAdaptationEnabled: boolean;
  };
  Browser: { mainCanvas: { source: HTMLCanvasElement } };
  TextureFormat: { R8G8B8A8: number };
  Texture2D: new (width: number, height: number, format: number, mipmap: boolean, read: boolean,
    sRGB: boolean, premultiplyAlpha: boolean) => Bitmap;
  Texture: {
    new (bitmap: Bitmap): Texture;
    create(source: Texture, x: number, y: number, width: number, height: number): Texture;
  };
  Sprite: new () => Sprite;
}

function load(doc: Document, name: string) {
  return new Promise<void>((resolve, reject) => {
    const script = doc.createElement("script");
    script.src = new URL(`./laya-engine/${name}`, document.baseURI).href;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error(`Cannot load ${name}`));
    doc.head.append(script);
  });
}

export const backend: Backend = {
  name: "LayaAir",
  async mount(root, stage) {
    // Laya owns a singleton window, viewport, input listeners and render loop.
    // A private same-origin document lets us release all of them on unmount.
    const frame = document.createElement("iframe");
    frame.title = "LayaAir 3.3";
    frame.tabIndex = -1;
    frame.style.cssText = "display:block;width:100%;height:100%;border:0;pointer-events:none";
    root.append(frame);
    try {
      const doc = frame.contentDocument!;
      await load(doc, "laya.core.js");
      await load(doc, "laya.webgl_2D.js");
      const { Laya } = frame.contentWindow as Window & { Laya: LayaRuntime };
      await Laya.init({ designWidth: stage.width, designHeight: stage.height, scaleMode: "showall" });
      Laya.stage.screenAdaptationEnabled = false;
      const canvas = Laya.Browser.mainCanvas.source;
      const bitmaps: Bitmap[] = [];
      const textures = textureCache<Texture>(image => {
        // Canvas pixels are sRGB. Match the texture metadata and premultiplied upload
        // so Laya doesn't gamma-encode already encoded translucent colors again.
        const bitmap = new Laya.Texture2D(image.width, image.height, Laya.TextureFormat.R8G8B8A8, false, false, true, true);
        bitmap.setImageData(image, true, false);
        bitmaps.push(bitmap);
        return new Laya.Texture(bitmap);
      }, (sheet, r) => Laya.Texture.create(sheet, r.x, r.y, r.width, r.height), texture => texture.destroy());
      const nodes = stage.sprites.map(item => {
        const node = new Laya.Sprite();
        node.texture = textures.get(item.image, item.region);
        node.size(item.width, item.height);
        node.pivot(item.width / 2, item.height / 2);
        Laya.stage.addChild(node);
        return { node, region: item.region };
      });
      return {
        canvas,
        resize(width, height) {
          Laya.stage.setScreenSize(width, height);
          canvas.style.cssText = "display:block;width:100vw;height:100vh;transform:none";
        },
        present() {
          stage.sprites.forEach((item, index) => {
            const binding = nodes[index]!;
            const { node } = binding;
            if (binding.region !== item.region) {
              node.texture = textures.get(item.image, item.region);
              node.size(item.width, item.height);
              binding.region = item.region;
            }
            node.alpha = item.opacity ?? 1;
            node.visible = item.visible;
            node.pos(item.x, item.y);
            node.rotation = item.rotation * 180 / Math.PI;
          });
        },
        dispose() {
          try {
            for (const { node } of nodes) node.destroy();
            textures.dispose();
            for (const bitmap of bitmaps) bitmap.destroy();
          } finally {
            frame.remove();
          }
        },
      };
    } catch (error) {
      frame.remove();
      throw error;
    }
  },
};
