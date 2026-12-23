"use client";

import { useCallback, useSyncExternalStore } from "react";
import { STORAGE_KEYS } from "@/lib/store/persistence";

export type ThemeMode = "dark" | "light";

const listeners = new Set<() => void>();
let currentTheme: ThemeMode = "dark";
let initialized = false;

function readInitialTheme(): ThemeMode {
  if (typeof window === "undefined") return "dark";
  try {
    const stored = window.localStorage.getItem(STORAGE_KEYS.theme);
    if (stored === "light" || stored === "dark") {
      return stored;
    }
  } catch {
    // Ignore storage errors
  }
  return document.documentElement.classList.contains("light") ? "light" : "dark";
}

function applyThemeToDocument(theme: ThemeMode): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.classList.toggle("dark", theme === "dark");
  root.classList.toggle("light", theme === "light");
  root.setAttribute("data-theme", theme);
}

function ensureInitialized(): void {
  if (typeof window === "undefined" || initialized) return;
  initialized = true;
  currentTheme = readInitialTheme();
  applyThemeToDocument(currentTheme);
}

function subscribeTheme(listener: () => void): () => void {
  ensureInitialized();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getThemeSnapshot(): ThemeMode {
  ensureInitialized();
  return currentTheme;
}

function getServerThemeSnapshot(): ThemeMode {
  return "dark";
}

export function setThemeMode(theme: ThemeMode): void {
  initialized = true;
  if (currentTheme === theme) {
    applyThemeToDocument(theme);
    return;
  }
  currentTheme = theme;
  applyThemeToDocument(theme);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_KEYS.theme, theme);
    } catch {
      // Ignore storage errors
    }
  }
  for (const listener of listeners) {
    listener();
  }
}

export function useTheme(): {
  theme: ThemeMode;
  toggleTheme: () => void;
  setTheme: (theme: ThemeMode) => void;
} {
  const theme = useSyncExternalStore(
    subscribeTheme,
    getThemeSnapshot,
    getServerThemeSnapshot
  );

  const setTheme = useCallback((next: ThemeMode) => {
    setThemeMode(next);
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeMode(currentTheme === "dark" ? "light" : "dark");
  }, []);

  return { theme, toggleTheme, setTheme };
}
