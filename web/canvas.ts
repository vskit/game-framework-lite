export interface CanvasHost {
  width: number;
  height: number;
  frame(context: CanvasRenderingContext2D, elapsed: number): void;
  pointer?(x: number, y: number): void;
  suspend?(): void;
}

/** CSS controls display size. Drawing and pointer coordinates use logical units. */
export function attachCanvas(canvas: HTMLCanvasElement, host: CanvasHost): () => void {
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D unavailable");
  const window = canvas.ownerDocument.defaultView;
  if (!window) throw new Error("Canvas requires an attached document");
  const doc = canvas.ownerDocument;
  const events = new AbortController();
  const signal = events.signal;

  const resize = () => {
    const bounds = canvas.getBoundingClientRect();
    const scale = Math.min(window.devicePixelRatio || 1, 3);
    canvas.width = Math.max(1, Math.round(bounds.width * scale));
    canvas.height = Math.max(1, Math.round(bounds.height * scale));
    ctx.setTransform(canvas.width / host.width, 0, 0, canvas.height / host.height, 0, 0);
  };
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();
  canvas.addEventListener("pointerdown", e => {
    if (!e.isPrimary || e.button !== 0) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width && rect.height) {
      host.pointer?.(
        (e.clientX - rect.left) * host.width / rect.width,
        (e.clientY - rect.top) * host.height / rect.height,
      );
    }
  }, { signal });

  let last: number | undefined;
  let handle: number;
  const frame = (timestamp: number) => {
    const dt = last === undefined ? 0 : Math.max(0, (timestamp - last) / 1000);
    last = timestamp;
    host.frame(ctx, dt);
    if (!signal.aborted && !doc.hidden) handle = window.requestAnimationFrame(frame);
  };
  doc.addEventListener("visibilitychange", () => {
    window.cancelAnimationFrame(handle);
    last = undefined;
    if (doc.hidden) host.suspend?.();
    else handle = window.requestAnimationFrame(frame);
  }, { signal });
  handle = window.requestAnimationFrame(frame);
  return () => {
    events.abort();
    observer.disconnect();
    window.cancelAnimationFrame(handle);
  };
}
