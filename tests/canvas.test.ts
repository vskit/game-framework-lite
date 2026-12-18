import assert from "node:assert/strict";
import test from "node:test";
import { attachCanvas } from "../web/canvas.ts";

test("Canvas host maps high-DPI input, skips hidden time and detaches listeners", t => {
  let pending: FrameRequestCallback | undefined;
  let disconnected = false;
  const doc = Object.assign(new EventTarget(), {
    hidden: false,
    defaultView: {
      devicePixelRatio: 2,
      requestAnimationFrame(callback: FrameRequestCallback) { pending = callback; return 1; },
      cancelAnimationFrame() { pending = undefined; },
    },
  });
  const canvas = Object.assign(new EventTarget(), {
    ownerDocument: doc, width: 0, height: 0,
    getBoundingClientRect: () => ({ left: 10, top: 10, width: 200, height: 320 }),
    getContext: () => ({ setTransform() {} }),
  });
  const original = globalThis.ResizeObserver;
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() { disconnected = true; }
  };
  t.after(() => { globalThis.ResizeObserver = original; });
  const times: number[] = [];
  const positions: number[][] = [];
  const exit = attachCanvas(canvas as unknown as HTMLCanvasElement, {
    width: 400, height: 640,
    frame: (_, dt) => times.push(dt),
    pointer: (x, y) => positions.push([x, y]),
  });
  assert.equal(canvas.width, 400);
  assert.equal(canvas.height, 640);
  const tap = () => canvas.dispatchEvent(Object.assign(new Event("pointerdown"), {
    button: 0, isPrimary: true, clientX: 110, clientY: 50,
  }));
  tap();
  pending!(1000);
  pending!(1020);
  doc.hidden = true;
  doc.dispatchEvent(new Event("visibilitychange"));
  assert.equal(typeof pending, "undefined");
  doc.hidden = false;
  doc.dispatchEvent(new Event("visibilitychange"));
  pending!(9000);
  exit();
  tap();
  assert.deepEqual(times, [0, 0.02, 0]);
  assert.deepEqual(positions, [[200, 80]]);
  assert.equal(typeof pending, "undefined");
  assert.ok(disconnected);
});
