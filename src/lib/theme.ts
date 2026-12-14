"use client";

import { useSyncExternalStore } from "react";
import { THEME_KEY } from "./theme-script";

export type Theme = "light" | "dark";

const BAR: Record<Theme, string> = { light: "#ffffff", dark: "#18211f" };
const system = (): Theme => (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");

function chosen(): Theme | null {
  try {
    const v = localStorage.getItem(THEME_KEY);
    return v === "light" || v === "dark" ? v : null;
  } catch {
    return null;
  }
}

const current = (): Theme => (document.documentElement.dataset.theme === "dark" ? "dark" : "light");
const listeners = new Set<() => void>();

/** ใช้โหมดที่เลือกไว้ ถ้าไม่ได้เลือกใช้ตามเครื่อง */
export function applyTheme(theme: Theme = chosen() ?? system()) {
  document.documentElement.dataset.theme = theme;
  // สีแถบสถานะของมือถือและกรอบหน้าต่างแอป
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute("content", BAR[theme]));
  listeners.forEach((f) => f());
}

/** เลือกตรงกับโหมดของเครื่อง = กลับไปเปลี่ยนตามเครื่องอัตโนมัติ */
export function toggleTheme() {
  const next: Theme = current() === "dark" ? "light" : "dark";
  try {
    if (next === system()) localStorage.removeItem(THEME_KEY);
    else localStorage.setItem(THEME_KEY, next);
  } catch {
    // จำค่าไม่ได้ แต่ยังเปลี่ยนให้เห็นในครั้งนี้
  }
  applyTheme(next);
}

export function watchTheme(): () => void {
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  const sync = () => applyTheme();
  const otherTab = (e: StorageEvent) => { if (e.key === THEME_KEY) applyTheme(); };
  media.addEventListener("change", sync);
  window.addEventListener("storage", otherTab);
  return () => {
    media.removeEventListener("change", sync);
    window.removeEventListener("storage", otherTab);
  };
}

export const useTheme = (): Theme =>
  useSyncExternalStore((f) => { listeners.add(f); return () => listeners.delete(f); }, current, () => "light");
