"use client";

import { useCallback, useEffect, useRef } from "react";
import {
  BaselineSeries,
  CandlestickSeries,
  ColorType,
  CrosshairMode,
  HistogramSeries,
  LineStyle,
  createChart,
  type BaselineData,
  type CandlestickData,
  type HistogramData,
  type IChartApi,
  type IPriceLine,
  type ISeriesApi,
  type MouseEventParams,
  type Time,
  type UTCTimestamp,
} from "lightweight-charts";
import { getChartTheme } from "@/components/charts/chartTheme";
import { formatISTFromUnixSec } from "@/lib/formatTime";
import { useTheme } from "@/lib/hooks/useTheme";
import { marketFeed } from "@/lib/market/feed";
import type { CandlePaise } from "@/lib/market/types";
import {
  calcPercentBps,
  formatINR,
  formatPercentBps,
  formatSignedINR,
  paiseToRupees,
} from "@/lib/money";
import { STOCK_MAP, type SymbolCode } from "@/lib/stocks";

export type ChartMode = "baseline" | "candles";
export type ChartTimeframe = "1m" | "5m";

export interface StockChartCanvasProps {
  symbol: SymbolCode;
  mode: ChartMode;
  timeframe: ChartTimeframe;
  avgCostPaise?: number;
  activeAlertPricesPaise?: number[];
}

const INR_CHART_FORMATTER = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const EMPTY_ALERTS: number[] = [];

function normalizeAscendingBars(bars: CandlePaise[]): CandlePaise[] {
  if (bars.length === 0) return [];
  const result: CandlePaise[] = [];
  for (const bar of bars) {
    const last = result[result.length - 1];
    if (!last || bar.time > last.time) {
      result.push(bar);
    } else if (bar.time === last.time) {
      result[result.length - 1] = bar;
    }
  }
  return result;
}

function toBaselineData(bars: CandlePaise[]): BaselineData<UTCTimestamp>[] {
  return bars.map((bar) => ({
    time: bar.time as UTCTimestamp,
    value: paiseToRupees(bar.close),
  }));
}

function toCandlestickData(bars: CandlePaise[]): CandlestickData<UTCTimestamp>[] {
  return bars.map((bar) => ({
    time: bar.time as UTCTimestamp,
    open: paiseToRupees(bar.open),
    high: paiseToRupees(bar.high),
    low: paiseToRupees(bar.low),
    close: paiseToRupees(bar.close),
  }));
}

function toVolumeData(
  bars: CandlePaise[],
  upColor: string,
  downColor: string
): HistogramData<UTCTimestamp>[] {
  return bars.map((bar) => ({
    time: bar.time as UTCTimestamp,
    value: bar.volume,
    color: bar.close >= bar.open ? upColor : downColor,
  }));
}

function extractCrosshairPriceRupees(
  point: unknown
): number | null {
  if (typeof point !== "object" || point === null) return null;
  const record = point as Record<string, unknown>;
  if (typeof record.value === "number" && Number.isFinite(record.value)) {
    return record.value;
  }
  if (typeof record.close === "number" && Number.isFinite(record.close)) {
    return record.close;
  }
  return null;
}

function getSourceBars(
  symbol: SymbolCode,
  mode: ChartMode,
  timeframe: ChartTimeframe
): CandlePaise[] {
  const raw =
    mode === "candles" && timeframe === "5m"
      ? marketFeed.getCandles5m(symbol)
      : marketFeed.getCandles1m(symbol);
  return normalizeAscendingBars(raw);
}

export default function StockChartCanvas({
  symbol,
  mode,
  timeframe,
  avgCostPaise,
  activeAlertPricesPaise = EMPTY_ALERTS,
}: StockChartCanvasProps) {
  const { theme } = useTheme();

  const containerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const mainSeriesRef = useRef<
    ISeriesApi<"Baseline"> | ISeriesApi<"Candlestick"> | null
  >(null);
  const mainSeriesModeRef = useRef<ChartMode | null>(null);
  const volumeSeriesRef = useRef<ISeriesApi<"Histogram"> | null>(null);
  const priceLinesRef = useRef<IPriceLine[]>([]);
  const lastMainTimeRef = useRef<number | null>(null);
  const lastVolTimeRef = useRef<number | null>(null);

  // Refs for latest props so imperative callbacks never see stale closures
  const symbolRef = useRef(symbol);
  const modeRef = useRef(mode);
  const timeframeRef = useRef(timeframe);
  const themeRef = useRef(theme);
  const isHoveringRef = useRef(false);

  // Direct DOM refs for crosshair scrub readout (zero React re-renders per mouse pixel)
  const readoutLabelRef = useRef<HTMLSpanElement | null>(null);
  const readoutPriceRef = useRef<HTMLSpanElement | null>(null);
  const readoutDeltaRef = useRef<HTMLSpanElement | null>(null);
  const readoutTimeRef = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    symbolRef.current = symbol;
    modeRef.current = mode;
    timeframeRef.current = timeframe;
    themeRef.current = theme;
  }, [symbol, mode, timeframe, theme]);

  const paintReadout = useCallback(
    (pricePaise: number, prevClosePaise: number, timeSec: number | null, scrubbing: boolean) => {
      const labelEl = readoutLabelRef.current;
      const priceEl = readoutPriceRef.current;
      const deltaEl = readoutDeltaRef.current;
      const timeEl = readoutTimeRef.current;
      if (!priceEl || !deltaEl || !timeEl || !labelEl) return;

      const deltaPaise = pricePaise - prevClosePaise;
      const deltaBps = calcPercentBps(deltaPaise, prevClosePaise);
      const isUp = deltaPaise > 0;
      const isDown = deltaPaise < 0;

      labelEl.textContent = scrubbing ? "CROSSHAIR" : "LIVE";
      labelEl.className = scrubbing
        ? "rounded-[4px] bg-accent-soft px-1.5 py-0.5 text-[10px] font-semibold tracking-[0.04em] text-accent-text"
        : "rounded-[4px] bg-surface-2 px-1.5 py-0.5 text-[10px] font-semibold tracking-[0.04em] text-fg-muted";

      priceEl.textContent = formatINR(pricePaise);
      deltaEl.textContent = `${formatSignedINR(deltaPaise)} (${formatPercentBps(deltaBps, { signed: true })})`;
      deltaEl.className = isUp
        ? "num text-[12px] font-medium text-profit"
        : isDown
          ? "num text-[12px] font-medium text-loss"
          : "num text-[12px] font-medium text-fg-muted";

      timeEl.textContent =
        timeSec !== null ? `${formatISTFromUnixSec(timeSec)} IST` : "--:--:-- IST";
    },
    []
  );

  const paintLiveReadout = useCallback(() => {
    const sym = symbolRef.current;
    const quote = marketFeed.getQuote(sym);
    const timeSec = Math.floor(quote.updatedAt / 1000);
    paintReadout(quote.ltpPaise, quote.prevClosePaise, timeSec, false);
  }, [paintReadout]);

  // 1. Create and tear down the Lightweight Charts instance once per mount
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const palette = getChartTheme(themeRef.current);
    const chart = createChart(container, {
      autoSize: true,
      layout: {
        background: { type: ColorType.Solid, color: palette.bg },
        textColor: palette.textMuted,
        fontFamily: "JetBrains Mono, ui-monospace, monospace",
        fontSize: 11,
        attributionLogo: true,
      },
      grid: {
        vertLines: { color: palette.grid },
        horzLines: { color: palette.grid },
      },
      rightPriceScale: {
        borderColor: palette.border,
        scaleMargins: {
          top: 0.1,
          bottom: 0.22,
        },
      },
      timeScale: {
        borderColor: palette.border,
        timeVisible: true,
        secondsVisible: false,
        tickMarkFormatter: (time: Time) => {
          if (typeof time === "number") {
            return formatISTFromUnixSec(time).slice(0, 5);
          }
          return String(time);
        },
      },
      crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: {
          color: palette.textMuted,
          labelBackgroundColor: palette.crosshairLabelBg,
        },
        horzLine: {
          color: palette.textMuted,
          labelBackgroundColor: palette.crosshairLabelBg,
        },
      },
      localization: {
        priceFormatter: (price: number) => INR_CHART_FORMATTER.format(price),
        timeFormatter: (time: Time) => {
          if (typeof time === "number") {
            return `${formatISTFromUnixSec(time)} IST`;
          }
          return String(time);
        },
      },
      handleScroll: {
        mouseWheel: true,
        pressedMouseMove: true,
      },
      handleScale: {
        axisPressedMouseMove: true,
        mouseWheel: true,
        pinch: true,
      },
    });

    const volumeSeries = chart.addSeries(HistogramSeries, {
      priceFormat: { type: "volume" },
      priceScaleId: "volume",
      lastValueVisible: false,
      priceLineVisible: false,
    });
    chart.priceScale("volume").applyOptions({
      scaleMargins: {
        top: 0.82,
        bottom: 0,
      },
    });

    const handleCrosshairMove = (param: MouseEventParams<Time>) => {
      const series = mainSeriesRef.current;
      if (!series || !param.time || !param.point) {
        isHoveringRef.current = false;
        paintLiveReadout();
        return;
      }

      const dataPoint = param.seriesData.get(series);
      const priceRupees = extractCrosshairPriceRupees(dataPoint);
      if (priceRupees === null) {
        isHoveringRef.current = false;
        paintLiveReadout();
        return;
      }

      const sym = symbolRef.current;
      const prevClosePaise = STOCK_MAP[sym].prevClosePaise;
      const pricePaise = Math.round(priceRupees * 100);
      const timeSec = typeof param.time === "number" ? param.time : null;
      isHoveringRef.current = true;
      paintReadout(pricePaise, prevClosePaise, timeSec, true);
    };

    chart.subscribeCrosshairMove(handleCrosshairMove);

    chartRef.current = chart;
    volumeSeriesRef.current = volumeSeries;

    return () => {
      chart.unsubscribeCrosshairMove(handleCrosshairMove);
      priceLinesRef.current = [];
      mainSeriesRef.current = null;
      mainSeriesModeRef.current = null;
      volumeSeriesRef.current = null;
      lastMainTimeRef.current = null;
      lastVolTimeRef.current = null;
      chart.remove();
      chartRef.current = null;
    };
  }, [paintLiveReadout, paintReadout]);

  // 2. Build/swap main series and load data when symbol, mode, or timeframe changes
  useEffect(() => {
    const chart = chartRef.current;
    const volumeSeries = volumeSeriesRef.current;
    if (!chart || !volumeSeries) return;

    const palette = getChartTheme(themeRef.current);
    const prevClosePaise = STOCK_MAP[symbol].prevClosePaise;
    const prevCloseRupees = paiseToRupees(prevClosePaise);

    // Clear old price lines before modifying or replacing series
    const existingMain = mainSeriesRef.current;
    if (existingMain && priceLinesRef.current.length > 0) {
      for (const line of priceLinesRef.current) {
        existingMain.removePriceLine(line);
      }
      priceLinesRef.current = [];
    }

    let mainSeries = existingMain;
    if (!mainSeries || mainSeriesModeRef.current !== mode) {
      if (mainSeries) {
        chart.removeSeries(mainSeries);
      }
      if (mode === "baseline") {
        mainSeries = chart.addSeries(BaselineSeries, {
          baseValue: { type: "price", price: prevCloseRupees },
          topLineColor: palette.profit,
          topFillColor1: palette.profitFillTop,
          topFillColor2: palette.profitFillBottom,
          bottomLineColor: palette.loss,
          bottomFillColor1: palette.lossFillBottom,
          bottomFillColor2: palette.lossFillTop,
          lineWidth: 2,
          priceLineVisible: true,
          lastValueVisible: true,
        });
      } else {
        mainSeries = chart.addSeries(CandlestickSeries, {
          upColor: palette.profit,
          downColor: palette.loss,
          wickUpColor: palette.profit,
          wickDownColor: palette.loss,
          borderVisible: false,
          priceLineVisible: true,
          lastValueVisible: true,
        });
      }
      mainSeriesRef.current = mainSeries;
      mainSeriesModeRef.current = mode;
    } else if (mode === "baseline") {
      (mainSeries as ISeriesApi<"Baseline">).applyOptions({
        baseValue: { type: "price", price: prevCloseRupees },
      });
    }

    const bars = getSourceBars(symbol, mode, timeframe);
    if (mode === "baseline") {
      (mainSeries as ISeriesApi<"Baseline">).setData(toBaselineData(bars));
    } else {
      (mainSeries as ISeriesApi<"Candlestick">).setData(toCandlestickData(bars));
    }

    volumeSeries.setData(
      toVolumeData(bars, palette.volumeUp, palette.volumeDown)
    );

    const lastBar = bars[bars.length - 1];
    lastMainTimeRef.current = lastBar ? lastBar.time : null;
    lastVolTimeRef.current = lastBar ? lastBar.time : null;

    chart.timeScale().fitContent();
    isHoveringRef.current = false;
    paintLiveReadout();
  }, [symbol, mode, timeframe, paintLiveReadout]);

  // 3. Synchronize chart colors and series styling on theme changes (hex/rgba only)
  useEffect(() => {
    const chart = chartRef.current;
    const mainSeries = mainSeriesRef.current;
    const volumeSeries = volumeSeriesRef.current;
    if (!chart || !mainSeries || !volumeSeries) return;

    const palette = getChartTheme(theme);

    chart.applyOptions({
      layout: {
        background: { type: ColorType.Solid, color: palette.bg },
        textColor: palette.textMuted,
      },
      grid: {
        vertLines: { color: palette.grid },
        horzLines: { color: palette.grid },
      },
      rightPriceScale: { borderColor: palette.border },
      timeScale: { borderColor: palette.border },
      crosshair: {
        vertLine: {
          color: palette.textMuted,
          labelBackgroundColor: palette.crosshairLabelBg,
        },
        horzLine: {
          color: palette.textMuted,
          labelBackgroundColor: palette.crosshairLabelBg,
        },
      },
    });

    if (mainSeriesModeRef.current === "baseline") {
      (mainSeries as ISeriesApi<"Baseline">).applyOptions({
        topLineColor: palette.profit,
        topFillColor1: palette.profitFillTop,
        topFillColor2: palette.profitFillBottom,
        bottomLineColor: palette.loss,
        bottomFillColor1: palette.lossFillBottom,
        bottomFillColor2: palette.lossFillTop,
      });
    } else {
      (mainSeries as ISeriesApi<"Candlestick">).applyOptions({
        upColor: palette.profit,
        downColor: palette.loss,
        wickUpColor: palette.profit,
        wickDownColor: palette.loss,
      });
    }

    const bars = getSourceBars(symbolRef.current, modeRef.current, timeframeRef.current);
    volumeSeries.setData(
      toVolumeData(bars, palette.volumeUp, palette.volumeDown)
    );
    const lastBar = bars[bars.length - 1];
    lastVolTimeRef.current = lastBar ? lastBar.time : null;
  }, [theme]);

  // 4. Maintain overlay price lines (Prev Close, Avg Cost, Active Alerts)
  useEffect(() => {
    const mainSeries = mainSeriesRef.current;
    if (!mainSeries) return;

    for (const line of priceLinesRef.current) {
      mainSeries.removePriceLine(line);
    }
    priceLinesRef.current = [];

    const palette = getChartTheme(theme);
    const nextLines: IPriceLine[] = [];

    nextLines.push(
      mainSeries.createPriceLine({
        price: paiseToRupees(STOCK_MAP[symbol].prevClosePaise),
        color: palette.prevClose,
        lineWidth: 1,
        lineStyle: LineStyle.Dotted,
        axisLabelVisible: false,
        title: "Prev Close",
      })
    );

    if (typeof avgCostPaise === "number" && avgCostPaise > 0) {
      nextLines.push(
        mainSeries.createPriceLine({
          price: paiseToRupees(avgCostPaise),
          color: palette.info,
          lineWidth: 1,
          lineStyle: LineStyle.Dashed,
          axisLabelVisible: true,
          title: "Avg",
        })
      );
    }

    for (const alertPricePaise of activeAlertPricesPaise) {
      if (!Number.isFinite(alertPricePaise) || alertPricePaise <= 0) continue;
      nextLines.push(
        mainSeries.createPriceLine({
          price: paiseToRupees(alertPricePaise),
          color: palette.warning,
          lineWidth: 1,
          lineStyle: LineStyle.Dashed,
          axisLabelVisible: true,
          title: "Alert",
        })
      );
    }

    priceLinesRef.current = nextLines;
  }, [symbol, mode, theme, avgCostPaise, activeAlertPricesPaise]);

  // 5. Subscribe to live market ticks and append monotonically
  useEffect(() => {
    return marketFeed.subscribeSymbol(symbol, () => {
      const mainSeries = mainSeriesRef.current;
      const volumeSeries = volumeSeriesRef.current;
      if (!mainSeries || !volumeSeries) return;

      const activeMode = modeRef.current;
      const activeTimeframe = timeframeRef.current;
      const raw =
        activeMode === "candles" && activeTimeframe === "5m"
          ? marketFeed.getCandles5m(symbol)
          : marketFeed.getCandles1m(symbol);
      const lastBar = raw[raw.length - 1];
      if (!lastBar) return;

      const prevMainTime = lastMainTimeRef.current;
      if (prevMainTime === null || lastBar.time >= prevMainTime) {
        if (activeMode === "baseline") {
          (mainSeries as ISeriesApi<"Baseline">).update({
            time: lastBar.time as UTCTimestamp,
            value: paiseToRupees(lastBar.close),
          });
        } else {
          (mainSeries as ISeriesApi<"Candlestick">).update({
            time: lastBar.time as UTCTimestamp,
            open: paiseToRupees(lastBar.open),
            high: paiseToRupees(lastBar.high),
            low: paiseToRupees(lastBar.low),
            close: paiseToRupees(lastBar.close),
          });
        }
        lastMainTimeRef.current = lastBar.time;
      }

      const prevVolTime = lastVolTimeRef.current;
      if (prevVolTime === null || lastBar.time >= prevVolTime) {
        const palette = getChartTheme(themeRef.current);
        volumeSeries.update({
          time: lastBar.time as UTCTimestamp,
          value: lastBar.volume,
          color: lastBar.close >= lastBar.open ? palette.volumeUp : palette.volumeDown,
        });
        lastVolTimeRef.current = lastBar.time;
      }

      if (!isHoveringRef.current) {
        paintLiveReadout();
      }
    });
  }, [symbol, paintLiveReadout]);

  return (
    <div className="flex flex-col">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-border-subtle bg-surface-1 px-4 py-1.5 text-[12px]">
        <span
          ref={readoutLabelRef}
          className="rounded-[4px] bg-surface-2 px-1.5 py-0.5 text-[10px] font-semibold tracking-[0.04em] text-fg-muted"
        >
          LIVE
        </span>
        <span
          ref={readoutPriceRef}
          className="num text-[12px] font-semibold text-fg-primary"
        >
          {formatINR(STOCK_MAP[symbol].startPricePaise)}
        </span>
        <span
          ref={readoutDeltaRef}
          className="num text-[12px] font-medium text-fg-muted"
        >
          —
        </span>
        <span
          ref={readoutTimeRef}
          className="num ml-auto font-mono text-[11px] text-fg-muted"
        >
          --:--:-- IST
        </span>
      </div>

      <div
        ref={containerRef}
        className="h-[340px] w-full"
        aria-label={`${symbol} live price chart`}
      />
    </div>
  );
}
