import { beforeEach, describe, expect, it } from "vitest";
import { MarketFeed } from "@/lib/market/feed";
import { STORAGE_KEYS } from "@/lib/store/persistence";
import { AlertsStore } from "@/lib/store/alertsStore";

describe("AlertsStore", () => {
  let feed: MarketFeed;
  let store: AlertsStore;

  beforeEach(() => {
    window.localStorage.clear();
    feed = new MarketFeed({ seed: 55 });
    store = new AlertsStore(feed);
    store.attachToFeed(feed);
  });

  it("triggers an 'above' alert exactly once on upward crossing", () => {
    feed.injectPrice("RELIANCE", 290000);
    const created = store.createAlert({
      symbol: "RELIANCE",
      direction: "above",
      targetInput: "2950.00",
    });
    expect(created.ok).toBe(true);

    // Tick below target does not fire
    feed.injectPrice("RELIANCE", 294999);
    expect(store.getToasts()).toHaveLength(0);

    // Crossing exactly onto target triggers once
    feed.injectPrice("RELIANCE", 295000);
    expect(store.getToasts()).toHaveLength(1);
    expect(store.getSnapshot()[0].status).toBe("triggered");
    expect(store.getSnapshot()[0].triggeredPricePaise).toBe(295000);

    // Dipping below and crossing again NEVER re-fires
    feed.injectPrice("RELIANCE", 294000);
    feed.injectPrice("RELIANCE", 296000);
    expect(store.getToasts()).toHaveLength(1);
  });

  it("triggers a 'below' alert on downward crossing", () => {
    feed.injectPrice("TCS", 415000);
    const created = store.createAlert({
      symbol: "TCS",
      direction: "below",
      targetInput: "4100",
    });
    expect(created.ok).toBe(true);

    feed.injectPrice("TCS", 410001);
    expect(store.getToasts()).toHaveLength(0);

    feed.injectPrice("TCS", 409950);
    expect(store.getToasts()).toHaveLength(1);
    expect(store.getToasts()[0].direction).toBe("below");
    expect(store.getToasts()[0].triggeredPricePaise).toBe(409950);
  });

  it("keeps ALL simultaneous alert triggers without overwriting toasts", () => {
    feed.injectPrice("INFY", 180000);
    store.createAlert({ symbol: "INFY", direction: "above", targetInput: "1820" });
    store.createAlert({ symbol: "INFY", direction: "above", targetInput: "1850" });

    // Single tick jumps over both targets simultaneously
    feed.injectPrice("INFY", 186000);
    expect(store.getToasts()).toHaveLength(2);
    expect(store.getSnapshot().every((a) => a.status === "triggered")).toBe(true);
  });

  it("catches intra-frame spike crossings before rAF flush", () => {
    feed.injectPrice("SBIN", 84000);
    store.createAlert({ symbol: "SBIN", direction: "above", targetInput: "860" });

    // Spike up and revert before any rAF flush occurs
    feed.injectPrice("SBIN", 86500, { flush: false });
    feed.injectPrice("SBIN", 83500, { flush: false });

    expect(store.getToasts()).toHaveLength(1);
    expect(store.getSnapshot()[0].status).toBe("triggered");
  });

  it("never re-fires a triggered alert after reload from storage", () => {
    feed.injectPrice("ITC", 49000);
    store.createAlert({ symbol: "ITC", direction: "above", targetInput: "500" });
    feed.injectPrice("ITC", 50500);
    expect(store.getToasts()).toHaveLength(1);

    // Simulate page reload with a fresh store instance reading localStorage
    const reloadedFeed = new MarketFeed({ seed: 77 });
    const reloadedStore = new AlertsStore(reloadedFeed);
    reloadedStore.attachToFeed(reloadedFeed);
    reloadedStore.reloadFromStorage();

    expect(reloadedStore.getSnapshot()[0].status).toBe("triggered");
    reloadedFeed.injectPrice("ITC", 49000);
    reloadedFeed.injectPrice("ITC", 51000);
    expect(reloadedStore.getToasts()).toHaveLength(0);
  });

  it("never fires a deleted alert and rejects invalid target inputs", () => {
    feed.injectPrice("LT", 360000);
    const bad = store.createAlert({
      symbol: "LT",
      direction: "above",
      targetInput: "-500",
    });
    expect(bad.ok).toBe(false);

    const created = store.createAlert({
      symbol: "LT",
      direction: "above",
      targetInput: "3650",
    });
    expect(created.ok).toBe(true);
    if (!created.ok) return;

    store.deleteAlert(created.alert.id);
    feed.injectPrice("LT", 370000);
    expect(store.getToasts()).toHaveLength(0);
  });

  it("recovers safely from corrupted storage", () => {
    window.localStorage.setItem(STORAGE_KEYS.alerts, "{bad-json");
    store.reloadFromStorage();
    expect(store.getSnapshot()).toHaveLength(0);
  });
});
