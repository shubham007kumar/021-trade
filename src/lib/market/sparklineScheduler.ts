export type SparklineDrawFn = (
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number
) => void;

interface CanvasEntry {
  draw: SparklineDrawFn;
  width: number;
  height: number;
}

/**
 * Shared single-rAF, single-ResizeObserver coordinator for all sparkline canvases.
 * Prevents spinning up one animation loop per watchlist row and avoids cumulative DPR scaling.
 */
class SparklineScheduler {
  private readonly entries = new Map<HTMLCanvasElement, CanvasEntry>();
  private readonly dirty = new Set<HTMLCanvasElement>();
  private resizeObserver: ResizeObserver | null = null;
  private rafId: number | null = null;

  private ensureObserver(): void {
    if (
      typeof window === "undefined" ||
      typeof ResizeObserver === "undefined" ||
      this.resizeObserver !== null
    ) {
      return;
    }

    this.resizeObserver = new ResizeObserver((observerEntries) => {
      for (const observerEntry of observerEntries) {
        const canvas = observerEntry.target as HTMLCanvasElement;
        const entry = this.entries.get(canvas);
        if (!entry) continue;
        const rect = observerEntry.contentRect;
        const nextWidth = Math.max(0, Math.floor(rect.width));
        const nextHeight = Math.max(0, Math.floor(rect.height));
        if (nextWidth !== entry.width || nextHeight !== entry.height) {
          entry.width = nextWidth;
          entry.height = nextHeight;
          this.markDirty(canvas);
        }
      }
    });
  }

  register(canvas: HTMLCanvasElement, draw: SparklineDrawFn): () => void {
    if (typeof window === "undefined") {
      return () => {};
    }

    this.ensureObserver();
    const rect = canvas.getBoundingClientRect();
    const entry: CanvasEntry = {
      draw,
      width: Math.max(0, Math.floor(rect.width)),
      height: Math.max(0, Math.floor(rect.height)),
    };
    this.entries.set(canvas, entry);
    this.resizeObserver?.observe(canvas);
    this.markDirty(canvas);

    return () => {
      this.entries.delete(canvas);
      this.dirty.delete(canvas);
      this.resizeObserver?.unobserve(canvas);
      if (this.entries.size === 0 && this.rafId !== null) {
        window.cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
    };
  }

  markDirty(canvas: HTMLCanvasElement): void {
    if (typeof window === "undefined" || !this.entries.has(canvas)) return;
    this.dirty.add(canvas);
    if (this.rafId === null) {
      this.rafId = window.requestAnimationFrame(this.flush);
    }
  }

  private readonly flush = (): void => {
    this.rafId = null;
    if (this.dirty.size === 0) return;

    const batch = Array.from(this.dirty);
    this.dirty.clear();

    const dpr = Math.max(1, window.devicePixelRatio || 1);

    for (const canvas of batch) {
      const entry = this.entries.get(canvas);
      if (!entry) continue;

      let width = entry.width;
      let height = entry.height;
      if (width <= 0 || height <= 0) {
        const rect = canvas.getBoundingClientRect();
        width = Math.max(0, Math.floor(rect.width));
        height = Math.max(0, Math.floor(rect.height));
        entry.width = width;
        entry.height = height;
      }
      if (width <= 0 || height <= 0) continue;

      const targetW = Math.max(1, Math.round(width * dpr));
      const targetH = Math.max(1, Math.round(height * dpr));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      const ctx = canvas.getContext("2d");
      if (!ctx) continue;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);
      entry.draw(ctx, width, height);
    }
  };
}

export const sparklineScheduler = new SparklineScheduler();
