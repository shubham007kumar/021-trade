import {
  MAX_ALERT_OR_PRICE_PAISE,
  parseRupeesToPaise,
} from "@/lib/money";
import { marketFeed, type MarketFeed } from "@/lib/market/feed";
import type { TickEvent } from "@/lib/market/types";
import { isSymbolCode, type SymbolCode } from "@/lib/stocks";
import { STORAGE_KEYS, readStorage, writeStorage } from "@/lib/store/persistence";
import { publishSync, subscribeSync } from "@/lib/store/sync";

export type AlertDirection = "above" | "below";
export type AlertStatus = "active" | "triggered";

export interface PriceAlert {
  id: string;
  symbol: SymbolCode;
  direction: AlertDirection;
  targetPaise: number;
  status: AlertStatus;
  createdAt: number;
  createdAtPricePaise: number;
  triggeredAt?: number;
  triggeredPricePaise?: number;
}

export interface AlertToast {
  id: string;
  alertId: string;
  symbol: SymbolCode;
  direction: AlertDirection;
  targetPaise: number;
  triggeredPricePaise: number;
  triggeredAt: number;
}

export interface CreateAlertInput {
  symbol: SymbolCode;
  direction: AlertDirection;
  targetInput: string | number;
}

export type CreateAlertResult =
  | { ok: true; alert: PriceAlert }
  | { ok: false; error: string };

const STORAGE_VERSION = 1;
const EMPTY_ALERTS: PriceAlert[] = [];
const EMPTY_TOASTS: AlertToast[] = [];

function createId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function isValidAlert(value: unknown): value is PriceAlert {
  if (typeof value !== "object" || value === null) return false;
  const a = value as Record<string, unknown>;
  if (typeof a.id !== "string" || !a.id) return false;
  if (typeof a.symbol !== "string" || !isSymbolCode(a.symbol)) return false;
  if (a.direction !== "above" && a.direction !== "below") return false;
  if (
    typeof a.targetPaise !== "number" ||
    !Number.isSafeInteger(a.targetPaise) ||
    a.targetPaise <= 0
  ) {
    return false;
  }
  if (a.status !== "active" && a.status !== "triggered") return false;
  if (typeof a.createdAt !== "number" || !Number.isFinite(a.createdAt)) return false;
  if (
    typeof a.createdAtPricePaise !== "number" ||
    !Number.isSafeInteger(a.createdAtPricePaise) ||
    a.createdAtPricePaise <= 0
  ) {
    return false;
  }
  if (
    a.triggeredAt !== undefined &&
    (typeof a.triggeredAt !== "number" || !Number.isFinite(a.triggeredAt))
  ) {
    return false;
  }
  if (
    a.triggeredPricePaise !== undefined &&
    (typeof a.triggeredPricePaise !== "number" ||
      !Number.isSafeInteger(a.triggeredPricePaise) ||
      a.triggeredPricePaise <= 0)
  ) {
    return false;
  }
  return true;
}

function isValidAlertsArray(data: unknown): data is PriceAlert[] {
  if (!Array.isArray(data)) return false;
  const seenIds = new Set<string>();
  for (const item of data) {
    if (!isValidAlert(item) || seenIds.has(item.id)) return false;
    seenIds.add(item.id);
  }
  return true;
}

export class AlertsStore {
  private alerts: PriceAlert[] = EMPTY_ALERTS;
  private toasts: AlertToast[] = EMPTY_TOASTS;
  private readonly activeBySymbol = new Map<SymbolCode, PriceAlert[]>();
  private readonly alertListeners = new Set<() => void>();
  private readonly toastListeners = new Set<() => void>();

  private feed: MarketFeed;
  private rawTickUnsub: (() => void) | null = null;
  private syncUnsub: (() => void) | null = null;
  private hydrated = false;

  constructor(feed: MarketFeed = marketFeed) {
    this.feed = feed;
  }

  private rebuildActiveIndex(): void {
    this.activeBySymbol.clear();
    for (const alert of this.alerts) {
      if (alert.status !== "active") continue;
      let bucket = this.activeBySymbol.get(alert.symbol);
      if (!bucket) {
        bucket = [];
        this.activeBySymbol.set(alert.symbol, bucket);
      }
      bucket.push(alert);
    }
  }

  private emitAlerts(): void {
    for (const listener of this.alertListeners) {
      listener();
    }
  }

  private emitToasts(): void {
    for (const listener of this.toastListeners) {
      listener();
    }
  }

  private commitAlerts(next: PriceAlert[], persist = true): void {
    this.alerts = next;
    this.rebuildActiveIndex();
    if (persist) {
      const updatedAt = Date.now();
      writeStorage(STORAGE_KEYS.alerts, STORAGE_VERSION, next);
      publishSync("alerts", updatedAt);
    }
    this.emitAlerts();
  }

  private readonly handleRawTick = (event: TickEvent): void => {
    const activeForSymbol = this.activeBySymbol.get(event.symbol);
    if (!activeForSymbol || activeForSymbol.length === 0) return;

    const triggeredIds = new Set<string>();
    const newToasts: AlertToast[] = [];

    for (const alert of activeForSymbol) {
      if (alert.status !== "active") continue;

      const crossedAbove =
        alert.direction === "above" &&
        event.prevPricePaise < alert.targetPaise &&
        event.nextPricePaise >= alert.targetPaise;

      const crossedBelow =
        alert.direction === "below" &&
        event.prevPricePaise > alert.targetPaise &&
        event.nextPricePaise <= alert.targetPaise;

      if (crossedAbove || crossedBelow) {
        triggeredIds.add(alert.id);
        newToasts.push({
          id: createId("toast"),
          alertId: alert.id,
          symbol: alert.symbol,
          direction: alert.direction,
          targetPaise: alert.targetPaise,
          triggeredPricePaise: event.nextPricePaise,
          triggeredAt: event.timestamp,
        });
      }
    }

    if (triggeredIds.size === 0) return;

    const nextAlerts = this.alerts.map((alert) =>
      triggeredIds.has(alert.id)
        ? {
            ...alert,
            status: "triggered" as const,
            triggeredAt: event.timestamp,
            triggeredPricePaise: event.nextPricePaise,
          }
        : alert
    );

    // Update index and persist IMMEDIATELY before emitting so an alert can never fire twice
    this.commitAlerts(nextAlerts, true);

    // Append ALL simultaneous triggers so no toast is ever overwritten
    this.toasts = [...this.toasts, ...newToasts];
    this.emitToasts();
  };

  attachToFeed(feed: MarketFeed): void {
    if (this.rawTickUnsub) {
      this.rawTickUnsub();
      this.rawTickUnsub = null;
    }
    this.feed = feed;
    this.rawTickUnsub = feed.onRawTick(this.handleRawTick);
  }

  private ensureFeedAttached(): void {
    if (!this.rawTickUnsub) {
      this.rawTickUnsub = this.feed.onRawTick(this.handleRawTick);
    }
  }

  hydrate(): void {
    if (typeof window === "undefined") return;
    this.ensureFeedAttached();
    if (this.hydrated) return;
    this.hydrated = true;

    const stored = readStorage(
      STORAGE_KEYS.alerts,
      STORAGE_VERSION,
      isValidAlertsArray
    );
    if (stored) {
      this.alerts = stored;
      this.rebuildActiveIndex();
      this.emitAlerts();
    }

    this.syncUnsub = subscribeSync("alerts", () => {
      this.reloadFromStorage();
    });
  }

  reloadFromStorage(): void {
    const stored = readStorage(
      STORAGE_KEYS.alerts,
      STORAGE_VERSION,
      isValidAlertsArray
    );
    this.alerts = stored ?? EMPTY_ALERTS;
    this.rebuildActiveIndex();
    this.emitAlerts();
  }

  dispose(): void {
    if (this.rawTickUnsub) {
      this.rawTickUnsub();
      this.rawTickUnsub = null;
    }
    if (this.syncUnsub) {
      this.syncUnsub();
      this.syncUnsub = null;
    }
    this.hydrated = false;
  }

  getSnapshot = (): PriceAlert[] => this.alerts;

  getServerSnapshot = (): PriceAlert[] => EMPTY_ALERTS;

  subscribe = (listener: () => void): (() => void) => {
    this.alertListeners.add(listener);
    return () => {
      this.alertListeners.delete(listener);
    };
  };

  getToasts = (): AlertToast[] => this.toasts;

  getServerToasts = (): AlertToast[] => EMPTY_TOASTS;

  subscribeToasts = (listener: () => void): (() => void) => {
    this.toastListeners.add(listener);
    return () => {
      this.toastListeners.delete(listener);
    };
  };

  dismissToast(id: string): void {
    if (!this.toasts.some((toast) => toast.id === id)) return;
    this.toasts = this.toasts.filter((toast) => toast.id !== id);
    this.emitToasts();
  }

  dismissAllToasts(): void {
    if (this.toasts.length === 0) return;
    this.toasts = EMPTY_TOASTS;
    this.emitToasts();
  }

  createAlert(input: CreateAlertInput): CreateAlertResult {
    if (!isSymbolCode(input.symbol)) {
      return { ok: false, error: "Invalid stock symbol." };
    }
    if (input.direction !== "above" && input.direction !== "below") {
      return { ok: false, error: "Choose an alert direction (above or below)." };
    }

    let targetPaise: number;
    if (typeof input.targetInput === "number") {
      if (
        !Number.isSafeInteger(input.targetInput) ||
        input.targetInput <= 0 ||
        input.targetInput > MAX_ALERT_OR_PRICE_PAISE
      ) {
        return {
          ok: false,
          error: "Target price must be a positive amount in paise.",
        };
      }
      targetPaise = input.targetInput;
    } else {
      const parsed = parseRupeesToPaise(input.targetInput);
      if (!parsed.ok) return parsed;
      targetPaise = parsed.value;
    }

    if (typeof window !== "undefined") {
      this.ensureFeedAttached();
    }

    const createdAtPricePaise = this.feed.getQuote(input.symbol).ltpPaise;
    const alert: PriceAlert = {
      id: createId("alt"),
      symbol: input.symbol,
      direction: input.direction,
      targetPaise,
      status: "active",
      createdAt: Date.now(),
      createdAtPricePaise,
    };

    this.commitAlerts([alert, ...this.alerts]);
    return { ok: true, alert };
  }

  deleteAlert(id: string): void {
    if (!this.alerts.some((alert) => alert.id === id)) return;
    this.commitAlerts(this.alerts.filter((alert) => alert.id !== id));
  }

  reset(): void {
    this.commitAlerts(EMPTY_ALERTS);
    if (this.toasts.length > 0) {
      this.toasts = EMPTY_TOASTS;
      this.emitToasts();
    }
  }
}

export const alertsStore = new AlertsStore(marketFeed);
