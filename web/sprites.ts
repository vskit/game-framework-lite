export type SpriteRegion = Readonly<{ x: number; y: number; width: number; height: number }>;

/** Image sources and draw order stay fixed. Use stable region identities for
 * animation. Positions are centers, rotation clockwise radians, opacity 0..1. */
export interface Sprite2D {
  readonly image: HTMLCanvasElement;
  region?: SpriteRegion;
  opacity?: number;
  readonly width: number;
  readonly height: number;
  x: number;
  y: number;
  rotation: number;
  visible: boolean;
}

export interface Stage2D {
  readonly width: number;
  readonly height: number;
  readonly sprites: readonly Sprite2D[];
}

export interface Renderer2D {
  readonly canvas: HTMLCanvasElement;
  resize(pixelWidth: number, pixelHeight: number): void;
  present(): void;
  dispose(): void;
}

export interface Backend {
  readonly name: string;
  mount(root: HTMLElement, stage: Stage2D): Promise<Renderer2D>;
}
