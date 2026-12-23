"use client";

import { useEffect, useRef } from "react";
import { marketFeed } from "@/lib/market/feed";
import { sparklineScheduler } from "@/lib/market/sparklineScheduler";
import type { SymbolCode } from "@/lib/stocks";
import { cn } from "@/lib/cn";

export interface CanvasSparklineProps {
  symbol: SymbolCode;
  width?: number;
  height?: number;
  className?: string;
}

const DARK_COLORS = {
  up: "#22c58b",
  upFillTop: "rgba(34, 197, 139, 0.24)",
  upFillBottom: "rgba(34, 197, 139, 0.0)",
  down: "#f2636d",
  downFillTop: "rgba(242, 99, 109, 0.0)",
  downFillBottom: "rgba(242, 99, 109, 0.22)",
  baseline: "rgba(130, 141, 163, 0.45)",
};

const LIGHT_COLORS = {
  up: "#0a7b55",
  upFillTop: "rgba(10, 123, 85, 0.18)",
  upFillBottom: "rgba(10, 123, 85, 0.0)",
  down: "#c42836",
  downFillTop: "rgba(196, 40, 54, 0.0)",
  downFillBottom: "rgba(196, 40, 54, 0.16)",
  baseline: "rgba(91, 102, 120, 0.40)",
};

export function CanvasSparkline({
  symbol,
  width = 84,
  height = 24,
  className,
}: CanvasSparklineProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const draw = (ctx: CanvasRenderingContext2D, w: number, h: number) => {
      ctx.clearRect(0, 0, w, h);
      const { points, prevClosePaise } = marketFeed.getSparkline(symbol);
      if (points.length < 2) return;

      const isDark = document.documentElement.classList.contains("dark");
      const palette = isDark ? DARK_COLORS : LIGHT_COLORS;

      let min = prevClosePaise;
      let max = prevClosePaise;
      for (let i = 0; i < points.length; i += 1) {
        const p = points[i];
        if (p < min) min = p;
        if (p > max) max = p;
      }

      const span = Math.max(max - min, Math.max(1, Math.round(prevClosePaise * 0.002)));
      const padY = 2;
      const drawH = Math.max(1, h - padY * 2);
      const toY = (val: number) => padY + ((max - val) / span) * drawH;
      const toX = (idx: number) => (idx / (points.length - 1)) * w;
      const baseY = toY(prevClosePaise);

      // Dotted previous-close baseline
      ctx.save();
      ctx.strokeStyle = palette.baseline;
      ctx.lineWidth = 1;
      ctx.setLineDash([2, 2]);
      ctx.beginPath();
      ctx.moveTo(0, baseY);
      ctx.lineTo(w, baseY);
      ctx.stroke();
      ctx.restore();

      const buildLinePath = () => {
        ctx.beginPath();
        for (let i = 0; i < points.length; i += 1) {
          const x = toX(i);
          const y = toY(points[i]);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
      };

      // Above-baseline green clip
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, w, Math.max(0, baseY));
      ctx.clip();

      buildLinePath();
      ctx.lineTo(w, baseY);
      ctx.lineTo(0, baseY);
      ctx.closePath();
      const upGrad = ctx.createLinearGradient(0, 0, 0, Math.max(1, baseY));
      upGrad.addColorStop(0, palette.upFillTop);
      upGrad.addColorStop(1, palette.upFillBottom);
      ctx.fillStyle = upGrad;
      ctx.fill();

      buildLinePath();
      ctx.strokeStyle = palette.up;
      ctx.lineWidth = 1.4;
      ctx.lineJoin = "round";
      ctx.stroke();
      ctx.restore();

      // Below-baseline red clip
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, baseY, w, Math.max(0, h - baseY));
      ctx.clip();

      buildLinePath();
      ctx.lineTo(w, baseY);
      ctx.lineTo(0, baseY);
      ctx.closePath();
      const downGrad = ctx.createLinearGradient(0, baseY, 0, h);
      downGrad.addColorStop(0, palette.downFillTop);
      downGrad.addColorStop(1, palette.downFillBottom);
      ctx.fillStyle = downGrad;
      ctx.fill();

      buildLinePath();
      ctx.strokeStyle = palette.down;
      ctx.lineWidth = 1.4;
      ctx.lineJoin = "round";
      ctx.stroke();
      ctx.restore();
    };

    const unregister = sparklineScheduler.register(canvas, draw);
    const unsubFeed = marketFeed.subscribeSymbol(symbol, () => {
      sparklineScheduler.markDirty(canvas);
    });

    // Redraw immediately when theme class changes
    const observer = new MutationObserver(() => {
      sparklineScheduler.markDirty(canvas);
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });

    return () => {
      observer.disconnect();
      unsubFeed();
      unregister();
    };
  }, [symbol]);

  return (
    <canvas
      ref={canvasRef}
      style={{ width, height }}
      aria-label={`${symbol} intraday sparkline`}
      role="img"
      className={cn("block shrink-0", className)}
    />
  );
}
