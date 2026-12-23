import { STORAGE_KEYS } from "@/lib/store/persistence";

export type SyncChannelName = "watchlists" | "portfolio" | "alerts";

interface SyncMessage {
  channel: SyncChannelName;
  updatedAt: number;
  tabId: string;
}

const BROADCAST_CHANNEL_NAME = "021-trade-sync";

function generateTabId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `tab-${Math.random().toString(36).slice(2)}-${Date.now()}`;
}

export const TAB_ID = generateTabId();

let sharedChannel: BroadcastChannel | null = null;

function getChannel(): BroadcastChannel | null {
  if (typeof window === "undefined" || typeof BroadcastChannel === "undefined") {
    return null;
  }
  if (!sharedChannel) {
    try {
      sharedChannel = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
    } catch {
      return null;
    }
  }
  return sharedChannel;
}

export function publishSync(channel: SyncChannelName, updatedAt: number = Date.now()): void {
  const bc = getChannel();
  if (!bc) return;

  const message: SyncMessage = {
    channel,
    updatedAt,
    tabId: TAB_ID,
  };
  try {
    bc.postMessage(message);
  } catch {
    // Ignore channel errors (e.g., closed or restricted context)
  }
}

export function subscribeSync(channel: SyncChannelName, handler: () => void): () => void {
  if (typeof window === "undefined") {
    return () => {};
  }

  const bc = getChannel();
  const storageKey = STORAGE_KEYS[channel];

  const onBroadcastMessage = (event: MessageEvent) => {
    const payload = event.data as Partial<SyncMessage> | null;
    if (!payload || typeof payload !== "object") return;
    if (payload.channel !== channel) return;
    if (payload.tabId === TAB_ID) return;
    handler();
  };

  const onStorageEvent = (event: StorageEvent) => {
    if (event.key !== storageKey) return;
    handler();
  };

  if (bc) {
    bc.addEventListener("message", onBroadcastMessage);
  }
  window.addEventListener("storage", onStorageEvent);

  return () => {
    if (bc) {
      bc.removeEventListener("message", onBroadcastMessage);
    }
    window.removeEventListener("storage", onStorageEvent);
  };
}
