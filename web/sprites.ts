/** Image sources and draw order stay fixed for a scene. Positions are centers;
 * rotations are clockwise radians, in a top-left logical coordinate system. */
export interface Sprite2D {
  readonly image: HTMLCanvasElement;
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
