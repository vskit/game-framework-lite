import type { SpriteRegion } from "./sprites.ts";

/** One GPU upload per sheet, one view per immutable source rectangle. */
export function textureCache<T>(upload: (image: HTMLCanvasElement) => T,
  slice: (sheet: T, region: SpriteRegion) => T,
  destroy: (texture: T, ownsSource: boolean) => void) {
  const sheets = new Map<HTMLCanvasElement, { root: T; views: Map<SpriteRegion, T> }>();
  return {
    get(image: HTMLCanvasElement, region?: SpriteRegion): T {
      let sheet = sheets.get(image);
      if (!sheet) {
        sheet = { root: upload(image), views: new Map() };
        sheets.set(image, sheet);
      }
      if (!region) return sheet.root;
      if (!sheet.views.has(region)) sheet.views.set(region, slice(sheet.root, region));
      return sheet.views.get(region)!;
    },
    dispose() {
      for (const { root, views } of sheets.values()) {
        for (const view of views.values()) destroy(view, false);
        destroy(root, true);
      }
      sheets.clear();
    },
  };
}
