import {
  MAX_ORDER_QTY,
  WALLET_STARTING_BALANCE_PAISE,
  calcAvgCostPaise,
  calcPercentBps,
  calcProportionalCostPaise,
  formatINR,
  parsePositiveIntegerQty,
} from "@/lib/money";
import { marketFeed, type MarketFeed } from "@/lib/market/feed";
import { isSymbolCode, type SymbolCode } from "@/lib/stocks";
import { STORAGE_KEYS, readStorage, writeStorage } from "@/lib/store/persistence";
import { publishSync, subscribeSync } from "@/lib/store/sync";

export type OrderSide = "BUY" | "SELL";

export interface Holding {
  symbol: SymbolCode;
  qty: number;
  totalCostPaise: number;
  avgCostPaise: number;
}

export interface Order {
  id: string;
  idempotencyKey: string;
  symbol: SymbolCode;
  side: OrderSide;
  qty: number;
  executedPricePaise: number;
  totalValuePaise: number;
  balanceAfterPaise: number;
  holdingQtyAfter: number;
  holdingAvgCostAfterPaise: number;
  createdAt: number;
  status: "EXECUTED";
}

export interface PortfolioSnapshot {
  balancePaise: number;
  holdings: Record<string, Holding>;
  orders: Order[];
}

export interface PortfolioSummary {
  totalInvestedPaise: number;
  totalCurrentValuePaise: number;
  totalPnlPaise: number;
  totalPnlBps: number;
  balancePaise: number;
  holdingCount: number;
}

export interface ExecuteOrderInput {
  symbol: SymbolCode;
  side: OrderSide;
  qtyInput: string | number;
  idempotencyKey: string;
}

export type ExecuteOrderResult =
  | { ok: true; order: Order }
  | { ok: false; error: string; duplicate?: boolean };

const STORAGE_VERSION = 1;

function createId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `ord-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function createDefaultSnapshot(): PortfolioSnapshot {
  return {
    balancePaise: WALLET_STARTING_BALANCE_PAISE,
    holdings: {},
    orders: [],
  };
}

function isValidHolding(value: unknown, expectedKey: string): value is Holding {
  if (typeof value !== "object" || value === null) return false;
  const h = value as Record<string, unknown>;
  if (typeof h.symbol !== "string" || !isSymbolCode(h.symbol)) return false;
  if (h.symbol !== expectedKey) return false;
  if (typeof h.qty !== "number" || !Number.isSafeInteger(h.qty) || h.qty <= 0) {
    return false;
  }
  if (
    typeof h.totalCostPaise !== "number" ||
    !Number.isSafeInteger(h.totalCostPaise) ||
    h.totalCostPaise < 0
  ) {
    return false;
  }
  if (
    typeof h.avgCostPaise !== "number" ||
    !Number.isSafeInteger(h.avgCostPaise) ||
    h.avgCostPaise < 0
  ) {
    return false;
  }
  return true;
}

function isValidOrder(value: unknown): value is Order {
  if (typeof value !== "object" || value === null) return false;
  const o = value as Record<string, unknown>;
  if (typeof o.id !== "string" || !o.id) return false;
  if (typeof o.idempotencyKey !== "string" || !o.idempotencyKey) return false;
  if (typeof o.symbol !== "string" || !isSymbolCode(o.symbol)) return false;
  if (o.side !== "BUY" && o.side !== "SELL") return false;
  if (typeof o.qty !== "number" || !Number.isSafeInteger(o.qty) || o.qty <= 0) {
    return false;
  }
  if (
    typeof o.executedPricePaise !== "number" ||
    !Number.isSafeInteger(o.executedPricePaise) ||
    o.executedPricePaise <= 0
  ) {
    return false;
  }
  if (
    typeof o.totalValuePaise !== "number" ||
    !Number.isSafeInteger(o.totalValuePaise) ||
    o.totalValuePaise <= 0
  ) {
    return false;
  }
  if (
    typeof o.balanceAfterPaise !== "number" ||
    !Number.isSafeInteger(o.balanceAfterPaise) ||
    o.balanceAfterPaise < 0
  ) {
    return false;
  }
  if (
    typeof o.holdingQtyAfter !== "number" ||
    !Number.isSafeInteger(o.holdingQtyAfter) ||
    o.holdingQtyAfter < 0
  ) {
    return false;
  }
  if (
    typeof o.holdingAvgCostAfterPaise !== "number" ||
    !Number.isSafeInteger(o.holdingAvgCostAfterPaise) ||
    o.holdingAvgCostAfterPaise < 0
  ) {
    return false;
  }
  if (typeof o.createdAt !== "number" || !Number.isFinite(o.createdAt)) return false;
  if (o.status !== "EXECUTED") return false;
  return true;
}

function isValidPortfolioSnapshot(data: unknown): data is PortfolioSnapshot {
  if (typeof data !== "object" || data === null) return false;
  const candidate = data as Record<string, unknown>;
  if (
    typeof candidate.balancePaise !== "number" ||
    !Number.isSafeInteger(candidate.balancePaise) ||
    candidate.balancePaise < 0
  ) {
    return false;
  }
  if (typeof candidate.holdings !== "object" || candidate.holdings === null || Array.isArray(candidate.holdings)) {
    return false;
  }
  for (const [key, value] of Object.entries(candidate.holdings)) {
    if (!isValidHolding(value, key)) return false;
  }
  if (!Array.isArray(candidate.orders)) return false;
  for (const order of candidate.orders) {
    if (!isValidOrder(order)) return false;
  }
  return true;
}

export function computePortfolioSummary(
  snapshot: PortfolioSnapshot,
  feed: MarketFeed = marketFeed
): PortfolioSummary {
  let totalInvestedPaise = 0;
  let totalCurrentValuePaise = 0;
  let holdingCount = 0;

  for (const holding of Object.values(snapshot.holdings)) {
    if (holding.qty <= 0) continue;
    holdingCount += 1;
    totalInvestedPaise += holding.totalCostPaise;
    const ltpPaise = feed.getQuote(holding.symbol).ltpPaise;
    totalCurrentValuePaise += holding.qty * ltpPaise;
  }

  const totalPnlPaise = totalCurrentValuePaise - totalInvestedPaise;
  const totalPnlBps = calcPercentBps(totalPnlPaise, totalInvestedPaise);

  return {
    totalInvestedPaise,
    totalCurrentValuePaise,
    totalPnlPaise,
    totalPnlBps,
    balancePaise: snapshot.balancePaise,
    holdingCount,
  };
}

export class PortfolioStore {
  private readonly serverSnapshot: PortfolioSnapshot = createDefaultSnapshot();
  private snapshot: PortfolioSnapshot = this.serverSnapshot;
  private readonly idempotencyKeys = new Set<string>();
  private readonly listeners = new Set<() => void>();
  private feed: MarketFeed;
  private hydrated = false;
  private syncUnsub: (() => void) | null = null;

  constructor(feed: MarketFeed = marketFeed) {
    this.feed = feed;
  }

  private rebuildIdempotencyIndex(): void {
    this.idempotencyKeys.clear();
    for (const order of this.snapshot.orders) {
      this.idempotencyKeys.add(order.idempotencyKey);
    }
  }

  private emit(): void {
    for (const listener of this.listeners) {
      listener();
    }
  }

  private commit(next: PortfolioSnapshot, persist = true): void {
    this.snapshot = next;
    this.rebuildIdempotencyIndex();
    if (persist) {
      const updatedAt = Date.now();
      writeStorage(STORAGE_KEYS.portfolio, STORAGE_VERSION, next);
      publishSync("portfolio", updatedAt);
    }
    this.emit();
  }

  attachFeed(feed: MarketFeed): void {
    this.feed = feed;
  }

  hydrate(): void {
    if (typeof window === "undefined" || this.hydrated) return;
    this.hydrated = true;

    const stored = readStorage(
      STORAGE_KEYS.portfolio,
      STORAGE_VERSION,
      isValidPortfolioSnapshot
    );
    if (stored) {
      this.snapshot = stored;
      this.rebuildIdempotencyIndex();
      this.emit();
    }

    this.syncUnsub = subscribeSync("portfolio", () => {
      this.reloadFromStorage();
    });
  }

  reloadFromStorage(): void {
    const stored = readStorage(
      STORAGE_KEYS.portfolio,
      STORAGE_VERSION,
      isValidPortfolioSnapshot
    );
    if (stored) {
      this.snapshot = stored;
    } else {
      this.snapshot = createDefaultSnapshot();
    }
    this.rebuildIdempotencyIndex();
    this.emit();
  }

  disposeSync(): void {
    if (this.syncUnsub) {
      this.syncUnsub();
      this.syncUnsub = null;
    }
    this.hydrated = false;
  }

  getSnapshot = (): PortfolioSnapshot => this.snapshot;

  getServerSnapshot = (): PortfolioSnapshot => this.serverSnapshot;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getHolding(symbol: SymbolCode): Holding | undefined {
    return this.snapshot.holdings[symbol];
  }

  getOrderById(id: string): Order | undefined {
    return this.snapshot.orders.find((order) => order.id === id);
  }

  executeOrder(input: ExecuteOrderInput): ExecuteOrderResult {
    const idempotencyKey = input.idempotencyKey.trim();
    if (!idempotencyKey) {
      return { ok: false, error: "Missing order submission key." };
    }
    if (this.idempotencyKeys.has(idempotencyKey)) {
      return {
        ok: false,
        duplicate: true,
        error: "This order was already submitted.",
      };
    }

    if (!isSymbolCode(input.symbol)) {
      return { ok: false, error: "Invalid stock symbol." };
    }

    let qty: number;
    if (typeof input.qtyInput === "number") {
      if (
        !Number.isSafeInteger(input.qtyInput) ||
        input.qtyInput <= 0 ||
        input.qtyInput > MAX_ORDER_QTY
      ) {
        return {
          ok: false,
          error: "Quantity must be a positive whole number.",
        };
      }
      qty = input.qtyInput;
    } else {
      const parsed = parsePositiveIntegerQty(input.qtyInput);
      if (!parsed.ok) {
        return parsed;
      }
      qty = parsed.value;
    }

    const executedPricePaise = this.feed.getQuote(input.symbol).ltpPaise;
    if (!Number.isSafeInteger(executedPricePaise) || executedPricePaise <= 0) {
      return { ok: false, error: "Live price unavailable for this stock." };
    }

    const totalBig = BigInt(qty) * BigInt(executedPricePaise);
    if (totalBig > BigInt(Number.MAX_SAFE_INTEGER)) {
      return { ok: false, error: "Order value exceeds supported range." };
    }
    const totalValuePaise = Number(totalBig);

    const existing = this.snapshot.holdings[input.symbol];
    const nextHoldings: Record<string, Holding> = { ...this.snapshot.holdings };
    let balanceAfterPaise: number;
    let holdingQtyAfter: number;
    let holdingAvgCostAfterPaise: number;

    if (input.side === "BUY") {
      if (totalValuePaise > this.snapshot.balancePaise) {
        return {
          ok: false,
          error: `Insufficient balance. Need ${formatINR(totalValuePaise)}, available ${formatINR(this.snapshot.balancePaise)}.`,
        };
      }

      balanceAfterPaise = this.snapshot.balancePaise - totalValuePaise;
      const prevQty = existing?.qty ?? 0;
      const prevCost = existing?.totalCostPaise ?? 0;
      const nextTotalCostBig = BigInt(prevCost) + BigInt(totalValuePaise);
      if (nextTotalCostBig > BigInt(Number.MAX_SAFE_INTEGER)) {
        return { ok: false, error: "Holding cost exceeds supported range." };
      }

      holdingQtyAfter = prevQty + qty;
      const nextTotalCostPaise = Number(nextTotalCostBig);
      holdingAvgCostAfterPaise = calcAvgCostPaise(nextTotalCostPaise, holdingQtyAfter);

      nextHoldings[input.symbol] = {
        symbol: input.symbol,
        qty: holdingQtyAfter,
        totalCostPaise: nextTotalCostPaise,
        avgCostPaise: holdingAvgCostAfterPaise,
      };
    } else {
      if (!existing || qty > existing.qty) {
        const owned = existing?.qty ?? 0;
        return {
          ok: false,
          error: `Insufficient shares. You hold ${owned} ${input.symbol}.`,
        };
      }

      const nextBalanceBig = BigInt(this.snapshot.balancePaise) + BigInt(totalValuePaise);
      if (nextBalanceBig > BigInt(Number.MAX_SAFE_INTEGER)) {
        return { ok: false, error: "Wallet balance exceeds supported range." };
      }
      balanceAfterPaise = Number(nextBalanceBig);

      if (qty === existing.qty) {
        delete nextHoldings[input.symbol];
        holdingQtyAfter = 0;
        holdingAvgCostAfterPaise = 0;
      } else {
        const removedCost = calcProportionalCostPaise(
          existing.totalCostPaise,
          qty,
          existing.qty
        );
        const remainingCost = Math.max(0, existing.totalCostPaise - removedCost);
        holdingQtyAfter = existing.qty - qty;
        holdingAvgCostAfterPaise = calcAvgCostPaise(remainingCost, holdingQtyAfter);

        nextHoldings[input.symbol] = {
          symbol: input.symbol,
          qty: holdingQtyAfter,
          totalCostPaise: remainingCost,
          avgCostPaise: holdingAvgCostAfterPaise,
        };
      }
    }

    const order: Order = {
      id: createId(),
      idempotencyKey,
      symbol: input.symbol,
      side: input.side,
      qty,
      executedPricePaise,
      totalValuePaise,
      balanceAfterPaise,
      holdingQtyAfter,
      holdingAvgCostAfterPaise,
      createdAt: Date.now(),
      status: "EXECUTED",
    };

    this.commit({
      balancePaise: balanceAfterPaise,
      holdings: nextHoldings,
      orders: [order, ...this.snapshot.orders],
    });

    return { ok: true, order };
  }

  reset(): void {
    this.commit(createDefaultSnapshot());
  }
}

export const portfolioStore = new PortfolioStore(marketFeed);
