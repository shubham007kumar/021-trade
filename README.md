# 021 Trade — Real-Time Equity Trading Web App

A browser-only, real-time NSE equity trading terminal built with **Next.js 16 (App Router)**, **React 19**, **TypeScript**, and **Tailwind CSS v4**, powered by a deterministic high-frequency mock market-data feed across the 10 assignment stocks:

`RELIANCE`, `TCS`, `INFY`, `HDFCBANK`, `ICICIBANK`, `SBIN`, `ITC`, `LT`, `BHARTIARTL`, `AXISBANK`

---

## Features

1. **Multi-Watchlist Manager (`/watchlists`)**
   - Create, rename, and delete multiple watchlists with inline validation.
   - Add/toggle stocks via a 10-stock picker modal showing live LTP and sector tags.
   - Drag-and-drop reordering with full **keyboard support** (`Space`/`Enter` + Arrow keys via `@dnd-kit/core` + `@dnd-kit/sortable`) and `aria-live="polite"` announcements.
   - Removing a stock unmounts its live subscriber immediately and persists across reloads.
   - Clicking any row navigates to `/trade?symbol=<SYM>` pre-filled with that stock.
   - Changes sync live across multiple open browser tabs (`BroadcastChannel` + `storage` fallback).

2. **Live Prices Overview (`/`)**
   - Continuous simulated market feed powering the entire app as the single source of truth.
   - All 10 NSE stocks with Prev Close, LTP, signed Change (₹ & %), dual-color baseline-split `<canvas>` sparklines, and quick Trade actions.
   - Compositor-only `::before` opacity tick flashes (green up / red down) throttled per symbol to stay legible at `50+` TPS without forced reflows.
   - Configurable tick rate (`1`, `5`, `10`, `25`, `50`, `100` ticks/s), Pause/Resume, Step +1 Tick, Reset Demo Data, and live `TPS · FPS` readout in the header pill.
   - `visibilitychange` catch-up keeps prices fresh after returning to a background tab.

3. **Interactive Chart, Buy/Sell Ticket & Orders (`/trade`, `/orders`, `/orders/[id]`)**
   - **TradingView `lightweight-charts` v5** interactive chart with `Baseline` (anchored to Previous Close) and `Candles` (`1m` / `5m`) modes, volume histogram, crosshair scrub readout, and live **Holding Avg Cost** & **Active Alert** price-line overlays.
   - Pre-filled symbol/side from URL query params (`?symbol=RELIANCE&side=BUY`).
   - Live LTP and calculated Order Value (`qty × LTP`), quick quantity presets (`1`, `10`, `25`, `50`), strict inline validation (`0`, negative, fractional, non-numeric, insufficient cash, insufficient shares held).
   - Double-submit protection via synchronous `useRef` mutex + `aria-busy` disabled button + atomic `idempotencyKey` check.
   - Dedicated order confirmation receipt (`/orders/[id]`) with copyable Order ID and updated cash/holding summary.
   - Newest-first persisted order history (`/orders`).

4. **Holdings & Live P&L (`/holdings`)**
   - 4-column flat hairline KPI strip: `Total Invested`, `Current Value`, `Total P&L (₹ & %)`, `Available Cash`.
   - Exact mathematical identity: `Total P&L === sum(Current Value) - sum(Total Invested) === sum(row.pnl)`.
   - Sortable by `P&L` (default descending), `Symbol`, and `Current Value`.
   - Rank-only subscription prevents whole-list re-renders when prices tick without changing row positions, plus automatic hover-pause & manual `"Lock order"` toggle.
   - Selling to zero removes the holding and reveals a clean empty state.

5. **Price Alerts (`/alerts`)**
   - Create `Above ≥` or `Below ≤` target alerts for any of the 10 stocks with live LTP distance hints and strict decimal validation.
   - Evaluated **synchronously on every raw tick** so even intra-frame spikes cannot be missed.
   - Fires **once per crossing**; immediately persists `status: "triggered"` so reloads never re-fire.
   - Simultaneous triggers all appear in the bottom-right stacked toast list (`Dismiss all` when ≥2).
   - Deleted alerts are purged immediately from the evaluator map and never fire.

---

## Getting Started

### Prerequisites
- Node.js `>= 20` (tested on `v24.12.0`)
- npm `>= 10`

### Install & Run
```bash
npm install
npm run dev
```
Open [http://localhost:3000](http://localhost:3000).

### Build & Verification Commands
```bash
npm run test        # Vitest unit & component tests (34 tests across 6 suites)
npm run typecheck   # TypeScript strict check (tsc --noEmit)
npm run lint        # ESLint
npm run build       # Production Next.js build (Turbopack)
npm run start       # Serve production build locally
```

---

## Key Design Decisions

- **Exact Integer-Paise Money Arithmetic (`src/lib/money.ts`):** Every price, balance (`₹10,00,000.00` = `100_000_000` paise), order value, cost basis, OHLC bar, and P&L is stored as an integer in paise. Partial sells use `BigInt` proportional rounding (`roundDivHalfAway`). Display formatting splits integer rupees/paise with `Intl.NumberFormat('en-IN')` and Unicode minus (`−`) — zero floating-point drift. Conversion to float rupees (`paise / 100`) happens strictly at the charting adapter boundary.
- **Sell Proceeds Rule:** On a simulated Sell order, the app deducts shares from holdings and **credits the wallet balance** by `qty × executedPricePaise`.
- **Single-Source-of-Truth Feed & `rAF` Coalescing (`src/lib/market/feed.ts`):** All views read from the same `marketFeed` singleton via `useSyncExternalStore`. At `50–100+` ticks/sec, a `20ms` accumulator emits accurate batches while a single `requestAnimationFrame` loop flushes only **dirty symbols** at `≤60Hz`. Raw ticks invoke `alertsStore` synchronously before coalescing so no price crossing is skipped.
- **Hybrid Canvas 2D Charting:** Inline row sparklines use a custom zero-dependency `<canvas>` coordinator (`sparklineScheduler.ts`) sharing one `rAF` loop and one `ResizeObserver`. `/trade` dynamically loads TradingView `lightweight-charts` v5 (`ssr: false`) using explicit hex/rgba theme maps (`chartTheme.ts`) to avoid Tailwind v4 `oklch()` color-parsing errors and to swap dark/light themes cleanly via `applyOptions()` without recreating the chart.
- **Compositor-Only Tick Flashes:** `LiveLtpCell` toggles alternating CSS keyframe names (`tick-fade-a` / `tick-fade-b`) via `data-flash` on a `::before` pseudo-element animating only `opacity` (`1 → 0`) — zero forced reflows and throttled per symbol (`260ms`) to avoid strobing at high tick rates. Respects `prefers-reduced-motion`.
- **Deterministic Seeded Intraday History:** A seeded PRNG generates 180 1-minute OHLC bars per symbol client-side so charts and sparklines look realistic immediately on load without SSR hydration mismatches.
- **Cross-Tab Sync:** Watchlists, portfolio (wallet, holdings, orders), and alerts persist in versioned `localStorage` envelopes with schema validation and sync across browser tabs via `BroadcastChannel('021-trade-sync')` + `storage` events with `TAB_ID` deduplication. Each tab runs its own local feed to avoid serializing 50–100 ticks/sec across IPC.
- **Design System & Accessibility:** Self-hosted `Inter Variable` and `JetBrains Mono Variable` (`tabular-nums lining-nums`), dark graphite default + daylight light theme (blocking inline `<head>` script prevents flash), single `lucide-react` icon library (`strokeWidth={1.75}`), WCAG AA/AAA contrast, and redundant `+`/`−` + `▲`/`▼` directional cues.

---

## Project Structure

```text
src/
  app/                 # Next.js App Router pages (/, /watchlists, /holdings, /trade, /orders, /orders/[id], /alerts)
  components/
    alerts/            # AlertForm, AlertsList
    charts/            # StockChart (dynamic ssr:false), StockChartCanvas (lwc v5), chartTheme
    holdings/          # HoldingsSummary, HoldingsTable, HoldingRow
    layout/            # AppShell, AppHeader, AppBootstrap, FeedControls, ThemeToggle, ToastStack
    market/            # MarketTable, MarketRow, LivePriceCell, CanvasSparkline, OverviewSummaryBar, OverviewWatchlistPanel
    trade/             # OrderTicket, OrderConfirmation, OrdersTable
    ui/                # Button, Badge, Card, Dialog, EmptyState
    watchlist/         # WatchlistWorkspace, WatchlistSortableList, WatchlistRow, WatchlistPicker
  lib/
    hooks/             # useStockSlice, useTheme, useHydrated
    market/            # feed, seedHistory, sparklineScheduler, types
    store/             # persistence, sync, watchlistStore, portfolioStore, alertsStore
    money.ts           # Integer-paise math & en-IN formatters
    stocks.ts          # 10 NSE stocks metadata
    ringBuffer.ts      # Bounded circular buffer for OHLC bars
    formatTime.ts      # IST formatters
    cn.ts              # Class-name helper
  __tests__/           # Vitest unit & component test suites
```

---

## Deployment

Deploy seamlessly to **Vercel** or **Netlify** with zero extra configuration:
1. Push this repository to GitHub.
2. Import the repo into Vercel (`vercel.com/new`) or Netlify.
3. Build command: `npm run build` · Output directory: `.next` (auto-detected).

---

## Walkthrough Checklist

- [ ] **Watchlists:** Create, rename, delete; add stocks via picker; drag + keyboard reorder (`Space` + Arrow keys); remove stock; reload; verify sync across 2 tabs.
- [ ] **Live Prices:** Switch feed to `50/s` (or `100/s` in popover), scroll smoothly, verify green/red flashes, switch tabs away & back.
- [ ] **Buy/Sell Ticket:** Place Buy & Sell orders; verify inline errors (`0`, `-5`, `1.5`, insufficient cash/shares); double-click submit places 1 order; confirm receipt & `/orders` history across reload.
- [ ] **Holdings:** Verify KPI strip equals sum of rows; test sorting (`P&L`, `Symbol`, `Current Value`) and hover-pause/`Lock order`; sell to zero to verify empty state.
- [ ] **Price Alerts:** Create `above`/`below` alerts (plus test invalid inputs); trigger simultaneous alerts and verify all stacked toasts appear; reload to confirm triggered alerts never re-fire; delete an active alert.

---

## Attribution

Interactive charts powered by [TradingView Lightweight Charts](https://www.tradingview.com/) (Apache License 2.0). All market prices and trades are simulated in the browser for demonstration purposes.
