"use client";

import { create } from "zustand";
import { currentDevice, isStandalone, type Device } from "./platform";

interface InstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}
type PromptWindow = Window & { __installPrompt?: InstallPromptEvent | null };

interface InstallState {
  device: Device | null;
  canPrompt: boolean;
  standalone: boolean;
  /** ติดตั้งเสร็จระหว่างที่เปิดหน้านี้อยู่ */
  justInstalled: boolean;
  offlineReady: boolean;
}

export const useInstall = create<InstallState>(() => ({
  device: null, canPrompt: false, standalone: false, justInstalled: false, offlineReady: false,
}));

export function watchInstall(): () => void {
  const w = window as PromptWindow;
  const mode = window.matchMedia("(display-mode: standalone)");
  const sync = () => useInstall.setState({ device: currentDevice(), canPrompt: !!w.__installPrompt, standalone: isStandalone() });
  const installed = () => {
    w.__installPrompt = null;
    useInstall.setState({ canPrompt: false, justInstalled: true });
  };
  sync();
  window.addEventListener("installprompt", sync);
  window.addEventListener("appinstalled", installed);
  mode.addEventListener("change", sync);
  return () => {
    window.removeEventListener("installprompt", sync);
    window.removeEventListener("appinstalled", installed);
    mode.removeEventListener("change", sync);
  };
}

/** เปิดหน้าต่างติดตั้งของเบราว์เซอร์ ต้องเรียกจากการกดปุ่มโดยตรง */
export async function promptInstall(): Promise<"accepted" | "dismissed" | "unavailable"> {
  const w = window as PromptWindow;
  const e = w.__installPrompt;
  if (!e) return "unavailable";
  w.__installPrompt = null; // ใช้ได้ครั้งเดียว เบราว์เซอร์จะส่งมาใหม่เองถ้ายังติดตั้งได้
  useInstall.setState({ canPrompt: false });
  await e.prompt();
  return (await e.userChoice).outcome;
}
