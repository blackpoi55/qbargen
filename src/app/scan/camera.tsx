"use client";

import { Camera, Flashlight, VideoOff } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { ReadResult } from "zxing-wasm/reader";
import { Button, Field, Notice, Select } from "@/components/ui";
import { scanImage } from "@/lib/scanner";

function explain(e: unknown): string {
  const name = e instanceof DOMException ? e.name : "";
  if (name === "NotAllowedError") return "ยังไม่ได้อนุญาตให้ใช้กล้อง กดไอคอนกล้องหรือแม่กุญแจในแถบที่อยู่เว็บ แล้วเลือกอนุญาต";
  if (name === "NotFoundError" || name === "OverconstrainedError") return "ไม่พบกล้องในเครื่องนี้ ใช้แท็บรูปภาพหรือเครื่องยิง USB แทนได้";
  if (name === "NotReadableError") return "กล้องถูกโปรแกรมอื่นใช้อยู่ ปิดโปรแกรมนั้นแล้วลองใหม่";
  return `เปิดกล้องไม่ได้: ${e instanceof Error ? e.message : String(e)}`;
}

type Corner = { x: number; y: number };

export function CameraScanner({ onFound }: { onFound: (r: ReadResult) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const track = useRef<MediaStreamTrack | null>(null);
  const report = useRef(onFound);
  const [running, setRunning] = useState(false);
  const [deviceId, setDeviceId] = useState("");
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [torch, setTorch] = useState<boolean | null>(null);
  const [outline, setOutline] = useState<{ w: number; h: number; shapes: Corner[][] } | null>(null);

  useEffect(() => { report.current = onFound; });
  // ออกจากหน้านี้แล้วปิดกล้องเสมอ (Next เก็บหน้าไว้แบบซ่อน ไม่ได้ unmount)
  useLayoutEffect(() => () => setRunning(false), []);

  useEffect(() => {
    if (!running) return;
    let live = true;
    let stream: MediaStream | undefined;
    const seen = new Map<string, number>();

    (async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setError("เบราว์เซอร์เปิดกล้องได้เฉพาะเว็บที่เป็น https:// หรือ localhost");
        setRunning(false);
        return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { ...(deviceId ? { deviceId: { exact: deviceId } } : { facingMode: { ideal: "environment" } }), width: { ideal: 1920 }, height: { ideal: 1080 } },
        });
        const el = video.current;
        if (!live || !el) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        el.srcObject = stream;
        await el.play();
        track.current = stream.getVideoTracks()[0];
        const caps = track.current.getCapabilities?.() as { torch?: boolean } | undefined;
        setTorch(caps?.torch ? false : null);
        setDevices((await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === "videoinput"));

        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
        while (live) {
          if (el.videoWidth) {
            const k = Math.min(1, 1280 / el.videoWidth);
            const w = (canvas.width = Math.round(el.videoWidth * k));
            const h = (canvas.height = Math.round(el.videoHeight * k));
            ctx.drawImage(el, 0, 0, w, h);
            const found = await scanImage(ctx.getImageData(0, 0, w, h), { many: true });
            if (!live) break;
            setOutline({ w, h, shapes: found.map(({ position: p }) => [p.topLeft, p.topRight, p.bottomRight, p.bottomLeft]) });
            const now = performance.now();
            for (const r of found) {
              // โค้ดเดิมที่ยังค้างอยู่หน้ากล้องไม่นับซ้ำ ต้องเอาออกก่อน 1.5 วินาที
              const last = seen.get(r.text) ?? -Infinity;
              seen.set(r.text, now);
              if (now - last > 1500) report.current(r);
            }
          }
          await new Promise((r) => setTimeout(r, 90));
        }
      } catch (e) {
        if (!live) return;
        setError(explain(e));
        setRunning(false);
      }
    })();

    return () => {
      live = false;
      stream?.getTracks().forEach((t) => t.stop());
      track.current = null;
      setOutline(null);
      setTorch(null);
    };
  }, [running, deviceId]);

  async function toggleTorch() {
    const next = !torch;
    try {
      await track.current?.applyConstraints({ advanced: [{ torch: next } as MediaTrackConstraintSet] });
      setTorch(next);
    } catch {
      setTorch(null);
    }
  }

  return (
    <div className="space-y-3">
      {error && <Notice tone="bad">{error}</Notice>}
      <div className={`relative overflow-hidden rounded-md bg-[#14201d] dark:bg-black ${running ? "" : "grid min-h-64 place-items-center p-6"}`}>
        <video ref={video} playsInline muted aria-label="ภาพจากกล้อง" className={running ? "block h-auto min-h-48 w-full" : "hidden"} />
        {running && outline && (
          <svg aria-hidden viewBox={`0 0 ${outline.w} ${outline.h}`} className="absolute inset-0 h-full w-full">
            {outline.shapes.map((s, i) => (
              <polygon key={i} points={s.map((p) => `${p.x},${p.y}`).join(" ")} fill="rgb(61 220 151 / .25)" stroke="#3ddc97" strokeWidth={outline.w / 200} strokeLinejoin="round" />
            ))}
          </svg>
        )}
        {!running && (
          <div className="text-center">
            <Button variant="primary" className="min-h-12 px-6" onClick={() => { setError(null); setRunning(true); }}>
              <Camera className="size-5" /> เปิดกล้อง
            </Button>
            <p className="mt-3 text-sm text-white/80">ภาพจากกล้องประมวลผลในเครื่องนี้ ไม่ถูกส่งออกไปไหน</p>
          </div>
        )}
      </div>
      {running && (
        <div className="flex flex-wrap items-end gap-2">
          {devices.length > 1 && (
            <Field label="กล้อง" className="min-w-40 flex-1">
              <Select value={deviceId} onChange={(e) => setDeviceId(e.target.value)}>
                <option value="">อัตโนมัติ</option>
                {devices.map((d, i) => <option key={d.deviceId} value={d.deviceId}>{d.label || `กล้อง ${i + 1}`}</option>)}
              </Select>
            </Field>
          )}
          {torch !== null && <Button aria-pressed={torch} onClick={toggleTorch}><Flashlight className="size-5" /> {torch ? "ปิดไฟ" : "เปิดไฟ"}</Button>}
          <Button onClick={() => setRunning(false)}><VideoOff className="size-5" /> ปิดกล้อง</Button>
        </div>
      )}
    </div>
  );
}
