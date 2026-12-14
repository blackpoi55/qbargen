"use client";

import { useEffect, useState, type ReactNode } from "react";
import { ensureFont, isFontReady } from "@/lib/fonts";
import { onStorageFull, STORE_KEY, useStore } from "@/lib/store";
import { Button, Notice, toast } from "./ui";

let hydration: Promise<void> | undefined;

/** รอข้อมูลที่บันทึกไว้ในเครื่องและฟอนต์ก่อนแสดงหน้า */
export function Ready({ children }: { children: ReactNode }) {
  const labelFont = useStore((s) => s.design.font);
  const singleFont = useStore((s) => s.single.font);
  const [hydrated, setHydrated] = useState(false);
  const [, bump] = useState(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    hydration ??= Promise.resolve(useStore.persist.rehydrate());
    let live = true;
    hydration.then(() => live && setHydrated(true));
    // เปิดหลายแท็บ: ดึงข้อมูลล่าสุดจากอีกแท็บมาใช้ จะได้ไม่บันทึกทับกัน
    const sync = (e: StorageEvent) => { if (e.key === STORE_KEY) void useStore.persist.rehydrate(); };
    window.addEventListener("storage", sync);
    onStorageFull(() => toast("พื้นที่บันทึกในเบราว์เซอร์เต็ม ให้กดบันทึกไฟล์งานเก็บไว้ก่อนปิดหน้านี้", true));
    return () => {
      live = false;
      window.removeEventListener("storage", sync);
    };
  }, []);

  useEffect(() => {
    if (!hydrated || error) return;
    let live = true;
    Promise.all([ensureFont(labelFont), ensureFont(singleFont)]).then(
      () => live && bump((n) => n + 1),
      (e: Error) => live && setError(e.message),
    );
    return () => { live = false; };
  }, [hydrated, labelFont, singleFont, error]);

  if (error) {
    return <Notice tone="bad" action={<Button onClick={() => setError(null)}>ลองใหม่</Button>}>{error}</Notice>;
  }
  if (!hydrated || !isFontReady(labelFont) || !isFontReady(singleFont)) {
    return <p role="status" className="text-mute py-24 text-center">กำลังเตรียมข้อมูล…</p>;
  }
  return children;
}
