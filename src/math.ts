export interface Vector2 { x: number; y: number }
export interface Rect extends Vector2 { width: number; height: number }
export interface Circle extends Vector2 { radius: number }

export function clamp(value: number, min: number, max: number): number {
  if (min > max) throw new RangeError("Invalid bounds");
  return Math.max(min, Math.min(value, max));
}

export function lerp(from: number, to: number, t: number): number {
  return from + (to - from) * t;
}

export function distanceSquared(a: Vector2, b: Vector2): number {
  return (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
}

/** Top-left origin, non-negative extents. Touching counts as contact. */
export function intersects(a: Rect | Circle, b: Rect | Circle): boolean {
  if ("radius" in a) {
    if ("radius" in b) return distanceSquared(a, b) <= (a.radius + b.radius) ** 2;
    const x = clamp(a.x, b.x, b.x + b.width);
    const y = clamp(a.y, b.y, b.y + b.height);
    return (x - a.x) ** 2 + (y - a.y) ** 2 <= a.radius ** 2;
  }
  if ("radius" in b) return intersects(b, a);
  return a.x <= b.x + b.width && b.x <= a.x + a.width
    && a.y <= b.y + b.height && b.y <= a.y + a.height;
}
