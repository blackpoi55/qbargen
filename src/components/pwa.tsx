"use client";

import { useEffect } from "react";
import { useInstall, watchInstall } from "@/lib/install";
import { isStandalone } from "@/lib/platform";

/** ลงทะเบียน service worker และคอยดูสถานะติดตั้ง ไม่แสดงอะไรบนจอ */
export function Pwa() {
  useEffect(() => watchInstall(), []);

  useEffect(() => {
    const sw = navigator.serviceWorker;
    if (!sw) return;
    if (process.env.NODE_ENV !== "production") {
      // ตอนพัฒนาไม่ใช้ และล้างตัวที่ค้างจากการลองรันจริงบนพอร์ตเดียวกัน
      void sw.getRegistrations().then((all) => all.forEach((r) => void r.unregister()));
      return;
    }
    sw.register(`/sw.js?v=${process.env.NEXT_PUBLIC_BUILD}`, { updateViaCache: "none" }).catch(() => {
      // ใช้งานออนไลน์ได้ตามปกติ แค่เปิดแบบไม่มีเน็ตไม่ได้
    });
    void sw.ready.then(() => useInstall.setState({ offlineReady: true }));
    // ขอให้เบราว์เซอร์ไม่ลบรายการป้ายเองเมื่อพื้นที่เครื่องใกล้เต็ม
    if (isStandalone()) void navigator.storage?.persist?.().catch(() => {});
  }, []);

  return null;
}
