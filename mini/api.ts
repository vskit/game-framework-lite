/** Shared subset of the wx and tt mini-game APIs. No browser globals or shims. */
export interface MiniImage {
  width: number;
  height: number;
  src: string;
  onload: (() => void) | null;
  onerror: (() => void) | null;
}

export interface Ink {
  fillStyle: string;
  globalAlpha: number;
  font: string;
  textAlign: string;
  textBaseline: string;
  save(): void;
  restore(): void;
  translate(x: number, y: number): void;
  rotate(radians: number): void;
  scale(x: number, y: number): void;
  beginPath(): void;
  rect(x: number, y: number, w: number, h: number): void;
  clip(): void;
  fillRect(x: number, y: number, w: number, h: number): void;
  fillText(text: string, x: number, y: number): void;
  drawImage(image: MiniImage, x: number, y: number, w: number, h: number): void;
  drawImage(image: MiniImage, sx: number, sy: number, sw: number, sh: number,
    x: number, y: number, w: number, h: number): void;
}

export interface MiniCanvas {
  width: number;
  height: number;
  getContext(kind: "2d"): Ink | null;
}

export interface MiniSound {
  src: string;
  play(): void;
  stop(): void;
  destroy(): void;
}

export interface WindowInfo {
  windowWidth: number;
  windowHeight: number;
  pixelRatio: number;
  statusBarHeight?: number;
  safeArea?: { left: number; top: number; right: number; bottom: number };
}

interface Touch {
  clientX?: number;
  clientY?: number;
  screenX?: number;
  screenY?: number;
}
export type TouchHandler = (event: { touches: Touch[]; changedTouches?: Touch[] }) => void;

export interface MiniAPI {
  createCanvas(): MiniCanvas;
  createImage(): MiniImage;
  createInnerAudioContext?(): MiniSound;
  getWindowInfo?(): WindowInfo;
  getSystemInfoSync(): WindowInfo;
  getMenuButtonBoundingClientRect?(): { bottom: number };
  getStorageSync(key: string): unknown;
  setStorageSync(key: string, value: string): void;
  onTouchStart(handler: TouchHandler): void;
  offTouchStart(handler: TouchHandler): void;
  onShow(handler: () => void): void;
  offShow(handler: () => void): void;
  onHide(handler: () => void): void;
  offHide(handler: () => void): void;
  onWindowResize?(handler: () => void): void;
  offWindowResize?(handler: () => void): void;
}

export interface FrameClock {
  request(callback: (ms: number) => void): number;
  cancel(id: number): void;
}
