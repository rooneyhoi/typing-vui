import { RAIN } from '../data/constants';

/**
 * A canvas drawn in logical coordinates (1280 wide). CSS decides how big the canvas looks; this
 * module makes the pixel buffer match (times the device pixel ratio, at most 2) and sets the
 * transform so the drawing code only ever sees logical pixels (ARCHITECTURE.md section 10).
 */
export interface CanvasStage {
  readonly canvas: HTMLCanvasElement;
  readonly ctx: CanvasRenderingContext2D;
  /** Buffer pixels per logical pixel. */
  readonly scale: number;
  /** Matches the buffer to the current CSS size. Returns false while the canvas is not laid out yet. */
  resize(): boolean;
  /** Clears the frame and sets the logical-coordinate transform. */
  begin(): void;
  dispose(): void;
}

const MAX_DPR = 2;
const RESIZE_DEBOUNCE_MS = 100;

export function createCanvasStage(
  canvas: HTMLCanvasElement,
  logicalWidth: number = RAIN.width,
  logicalHeight: number = RAIN.canvasHeight,
): CanvasStage {
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas 2D is not available in this browser');
  const ctx: CanvasRenderingContext2D = context;
  let scale = 1;
  let timer: number | null = null;

  const stage: CanvasStage = {
    canvas,
    ctx,
    get scale() {
      return scale;
    },
    resize(): boolean {
      const cssWidth = canvas.clientWidth;
      if (cssWidth <= 0) return false; // not on the page yet
      const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
      const width = Math.max(1, Math.round(cssWidth * dpr));
      const height = Math.max(1, Math.round((width * logicalHeight) / logicalWidth));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      scale = width / logicalWidth;
      return true;
    },
    begin(): void {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
    },
    dispose(): void {
      window.removeEventListener('resize', onResize);
      if (timer !== null) window.clearTimeout(timer);
    },
  };

  // Resizing the buffer clears it, so wait until the window stops changing size.
  const onResize = (): void => {
    if (timer !== null) window.clearTimeout(timer);
    timer = window.setTimeout(() => stage.resize(), RESIZE_DEBOUNCE_MS);
  };
  window.addEventListener('resize', onResize);
  return stage;
}

/** requestAnimationFrame wrapper: reports the real time since the previous frame. */
export class FrameLoop {
  private id: number | null = null;
  private last: number | null = null;

  constructor(private readonly onFrame: (frameMs: number) => void) {}

  get running(): boolean {
    return this.id !== null;
  }

  start(): void {
    if (this.id !== null) return;
    this.last = null;
    const tick = (now: number): void => {
      this.id = window.requestAnimationFrame(tick);
      // A hidden tab can hand us a huge gap; the stepper drops what it cannot catch up on.
      const frameMs = this.last === null ? 0 : Math.min(now - this.last, 250);
      this.last = now;
      this.onFrame(frameMs);
    };
    this.id = window.requestAnimationFrame(tick);
  }

  stop(): void {
    if (this.id !== null) window.cancelAnimationFrame(this.id);
    this.id = null;
    this.last = null;
  }
}
