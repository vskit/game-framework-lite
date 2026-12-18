import { clamp, lerp, type Vector2 } from "./math.ts";

/** Centered world camera. The screen always starts at top left, positive Y down. */
export class Camera2D {
  readonly width: number;
  readonly height: number;
  readonly center: Vector2 = { x: 0, y: 0 };
  #direction: number;

  constructor(width: number, height: number, yAxis: "up" | "down" = "down") {
    if (![width, height].every(n => Number.isFinite(n) && n > 0)) {
      throw new RangeError("Invalid viewport");
    }
    this.width = width;
    this.height = height;
    this.#direction = yAxis === "up" ? -1 : 1;
  }

  follow(target: Vector2, fraction = 1): void {
    const t = clamp(fraction, 0, 1);
    this.center.x = lerp(this.center.x, target.x, t);
    this.center.y = lerp(this.center.y, target.y, t);
  }

  project(point: Vector2, out: Vector2 = { x: 0, y: 0 }): Vector2 {
    out.x = this.width / 2 + point.x - this.center.x;
    out.y = this.height / 2 + (point.y - this.center.y) * this.#direction;
    return out;
  }

  unproject(point: Vector2): Vector2 {
    return {
      x: this.center.x + point.x - this.width / 2,
      y: this.center.y + (point.y - this.height / 2) * this.#direction,
    };
  }
}
