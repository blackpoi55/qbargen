export type Os = "android" | "ios" | "mac" | "windows" | "other";
export type Browser = "chrome" | "edge" | "safari" | "samsung" | "firefox" | "line" | "inapp";

export interface Device {
  os: Os;
  browser: Browser;
}

export function detect(ua: string, touchPoints = 0): Device {
  // iPad รุ่นใหม่แจ้งตัวเองว่าเป็น Mac แต่มีจอสัมผัส
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && touchPoints > 1);
  const os: Os = ios ? "ios" : /Android/.test(ua) ? "android" : /Macintosh/.test(ua) ? "mac" : /Windows/.test(ua) ? "windows" : "other";
  const browser: Browser = /\bLine\//i.test(ua) ? "line"
    : /FBAN|FBAV|FB_IAB|Instagram|musical_ly|Bytedance|TikTok|; wv\)/i.test(ua) ? "inapp"
    : /SamsungBrowser/.test(ua) ? "samsung"
    : /Edg(e|A|iOS)?\//.test(ua) ? "edge"
    : /Firefox|FxiOS/.test(ua) ? "firefox"
    : /Chrome|CriOS/.test(ua) ? "chrome"
    : "safari";
  return { os, browser };
}

export const currentDevice = (): Device => detect(navigator.userAgent, navigator.maxTouchPoints);

/** เปิดจากไอคอนแอปอยู่ ไม่ใช่ในแท็บเบราว์เซอร์ */
export const isStandalone = () =>
  window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
