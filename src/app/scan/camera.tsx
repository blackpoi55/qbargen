"use client";

import { Camera, Check, Flashlight, VideoOff, X } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import type { ReadResult } from "zxing-wasm/reader";
import { Button, cx, Field, Notice, Select } from "@/components/ui";
import { AIM, aimRegion, nearestToCenter } from "@/lib/aim";
import { CAMERA_ORDER, confirmer, PASSES } from "@/lib/frame";
import { scanRegion, warmUpScanner } from "@/lib/scanner";

function explain(e: unknown): string {
  const name = e instanceof DOMException ? e.name : "";
  if (name === "NotAllowedError") return "ยังไม่ได้อนุญาตให้ใช้กล้อง กดไอคอนกล้องหรือแม่กุญแจในแถบที่อยู่เว็บ แล้วเลือกอนุญาต";
  if (name === "NotFoundError" || name === "OverconstrainedError") return "ไม่พบกล้องในเครื่องนี้ ใช้แท็บรูปภาพหรือเครื่องยิง USB แทนได้";
  if (name === "NotReadableError") return "กล้องถูกโปรแกรมอื่นใช้อยู่ ปิดโปรแกรมนั้นแล้วลองใหม่";
  return `เปิดกล้องไม่ได้: ${e instanceof Error ? e.message : String(e)}`;
}

type Range = { min: number; max: number };
type Caps = MediaTrackCapabilities & { torch?: boolean; zoom?: Range; focusMode?: string[] };
const SIZE = { width: { ideal: 2560 }, height: { ideal: 1440 } };
export interface ScanVerdict { ok: boolean | null; name: string }

/** เล็งนานเท่านี้แล้วยังไม่ติด ให้แนะนำวิธีแก้ */
const STUCK_MS = 7000;

export function CameraScanner({ onFound, onStart }: { onFound: (r: ReadResult) => ScanVerdict; onStart?: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const track = useRef<MediaStreamTrack | null>(null);
  const tuned = useRef<Record<string, unknown>>({});
  const report = useRef(onFound);
  const [running, setRunning] = useState(false);
  const [session, setSession] = useState(0);
  const [live, setLive] = useState(false);
  const [deviceId, setDeviceId] = useState("");
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [torch, setTorch] = useState<boolean | null>(null);
  const [zoom, setZoom] = useState<{ value: number; steps: number[] } | null>(null);
  const [inFrame, setInFrame] = useState(false);
  const [stuck, setStuck] = useState(false);
  const [last, setLast] = useState<(ScanVerdict & { text: string }) | null>(null);

  useEffect(() => { report.current = onFound; });
  useEffect(() => warmUpScanner(), []);
  // ออกจากหน้านี้แล้วปิดกล้องเสมอ (Next เก็บหน้าไว้แบบซ่อน ไม่ได้ unmount)
  useLayoutEffect(() => () => setRunning(false), []);

  /** คำสั่งใหม่ล้างของเก่าทั้งหมด จึงส่งโฟกัส ซูม ไฟ และความละเอียดไปพร้อมกันทุกครั้ง */
  const tune = useCallback(async (change: Record<string, unknown>): Promise<boolean> => {
    const next = { ...tuned.current, ...change };
    try {
      await track.current?.applyConstraints({ ...SIZE, advanced: Object.entries(next).map(([k, v]) => ({ [k]: v }) as MediaTrackConstraintSet) });
      tuned.current = next;
      return true;
    } catch {
      return false; // ไม่รองรับก็ใช้ค่าเดิมของกล้องต่อได้
    }
  }, []);

  // สลับไปแอปอื่นแล้วกลับมา มือถือมักตัดกล้องไปแล้วภาพค้าง ต้องเปิดใหม่
  useEffect(() => {
    if (!running) return;
    const back = () => {
      if (document.visibilityState === "visible" && (track.current?.readyState !== "live" || track.current.muted || video.current?.paused)) setSession((n) => n + 1);
    };
    document.addEventListener("visibilitychange", back);
    return () => document.removeEventListener("visibilitychange", back);
  }, [running]);

  useEffect(() => {
    if (!running) return;
    let alive = true;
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
          video: { ...(deviceId ? { deviceId: { exact: deviceId } } : { facingMode: { ideal: "environment" } }), ...SIZE },
        });
        const el = video.current;
        if (!alive || !el) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        el.srcObject = stream;
        await el.play();
        const cam = stream.getVideoTracks()[0];
        track.current = cam;
        const caps = cam.getCapabilities?.() as Caps | undefined;
        setTorch(caps?.torch ? false : null);
        tuned.current = {};
        if (caps?.focusMode?.includes("continuous")) await tune({ focusMode: "continuous" });
        if (caps?.zoom && caps.zoom.max >= 2) {
          const steps = [1, 2, 3].filter((z) => z >= caps.zoom!.min && z <= caps.zoom!.max);
          // กล้องมือถือโฟกัสใกล้มากไม่ได้ ซูม 2 เท่าทำให้ถือห่างในระยะที่ชัดแล้วโค้ดยังใหญ่พอ
          setZoom({ value: (await tune({ zoom: 2 })) ? 2 : 1, steps });
        }
        if (!alive) return;
        setLive(true);
        setDevices((await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === "videoinput"));

        const canvas = document.createElement("canvas");
        const confirm = confirmer();
        let lastHit = performance.now() - 600;
        for (let n = 0; alive; n++) {
          if (el.videoWidth && el.clientWidth) {
            const r = aimRegion({ w: el.videoWidth, h: el.videoHeight }, { w: el.clientWidth, h: el.clientHeight });
            const pass = CAMERA_ORDER[n % CAMERA_ORDER.length];
            const { found, w, h } = await scanRegion(el, r, PASSES[pass], canvas);
            if (!alive) break;
            const now = performance.now();
            const near = nearestToCenter(found, w, h);
            const hit = near && confirm(near.text, near.format, pass, now) ? near : undefined;
            if (hit) {
              lastHit = now;
              // โค้ดเดิมที่ยังค้างอยู่หน้ากล้องไม่นับซ้ำ ต้องเอาออกก่อน 1.5 วินาที
              const before = seen.get(hit.text) ?? -Infinity;
              seen.set(hit.text, now);
              if (now - before > 1500) setLast({ text: hit.text, ...report.current(hit) });
            }
            // เลื่อนไปป้ายอื่นแล้ว ผลของป้ายเก่าต้องไม่ค้างบนภาพ
            if (now - lastHit > 3000) setLast(null);
            setInFrame(now - lastHit < 600);
            setStuck(now - lastHit > STUCK_MS);
          }
          await new Promise((r) => setTimeout(r, 30));
        }
      } catch (e) {
        if (!alive) return;
        setError(explain(e));
        setRunning(false);
      }
    })();

    return () => {
      alive = false;
      stream?.getTracks().forEach((t) => t.stop());
      track.current = null;
      setLive(false);
      setInFrame(false);
      setStuck(false);
      setTorch(null);
      setZoom(null);
      setLast(null);
    };
  }, [running, deviceId, session, tune]);

  async function toggleTorch() {
    setTorch((await tune({ torch: !torch })) ? !torch : null);
  }
  async function changeZoom(value: number) {
    const ok = await tune({ zoom: value });
    setZoom((z) => (ok && z ? { ...z, value } : null));
  }

  return (
    <div className="space-y-3">
      {error && <Notice tone="bad">{error}</Notice>}
      <div className={cx("relative overflow-hidden rounded-md bg-[#14201d] dark:bg-black", running ? "h-[min(56dvh,30rem)] min-h-64" : "grid min-h-64 place-items-center p-6")}>
        <video ref={video} playsInline muted aria-label="ภาพจากกล้อง" className={running ? "size-full object-cover" : "hidden"} />
        {running && (live ? <AimFrame hit={inFrame} last={last} /> : <p role="status" className="absolute inset-0 grid place-items-center text-white/80">กำลังเปิดกล้อง…</p>)}
        {!running && (
          <div className="text-center">
            <Button variant="primary" className="min-h-12 px-6" onClick={() => { setError(null); onStart?.(); setRunning(true); }}>
              <Camera className="size-5" /> เปิดกล้อง
            </Button>
            <p className="mt-3 text-sm text-white/80">ภาพจากกล้องประมวลผลในเครื่องนี้ ไม่ถูกส่งออกไปไหน</p>
          </div>
        )}
      </div>
      {stuck && (
        <Notice tone="warn">
          ยังอ่านไม่ได้ ลองขยับเข้าออกจนเส้นคมชัดและเต็มกรอบ{torch === false && " หรือกดเปิดไฟ"} ถ้าเส้นบนป้ายเล็กจนติดกัน ต้องพิมพ์ใหม่ให้ใหญ่ขึ้นหรือใช้ Data Matrix
        </Notice>
      )}
      {running && (
        <div className="flex flex-wrap items-end gap-2">
          {zoom && zoom.steps.length > 1 && (
            <div role="group" aria-label="ซูม" className="flex gap-1">
              {zoom.steps.map((z) => (
                <Button key={z} aria-pressed={zoom.value === z} className="aria-pressed:border-brand aria-pressed:bg-brand-soft aria-pressed:text-brand-deep tabular-nums" onClick={() => changeZoom(z)}>{z}×</Button>
              ))}
            </div>
          )}
          {torch !== null && <Button aria-pressed={torch} onClick={toggleTorch}><Flashlight className="size-5" /> {torch ? "ปิดไฟ" : "เปิดไฟ"}</Button>}
          <Button onClick={() => setRunning(false)}><VideoOff className="size-5" /> ปิดกล้อง</Button>
          {devices.length > 1 && (
            <Field label="กล้อง" className="min-w-40 flex-1">
              <Select value={deviceId} onChange={(e) => setDeviceId(e.target.value)}>
                <option value="">อัตโนมัติ</option>
                {devices.map((d, i) => <option key={d.deviceId} value={d.deviceId}>{d.label || `กล้อง ${i + 1}`}</option>)}
              </Select>
            </Field>
          )}
        </div>
      )}
    </div>
  );
}

/** กรอบเล็ง: รอบนอกมืดลง มุมทั้งสี่และเส้นกลางบอกตำแหน่งโค้ด เขียวเมื่ออ่านติด */
function AimFrame({ hit, last }: { hit: boolean; last: (ScanVerdict & { text: string }) | null }) {
  const color = hit ? "border-[#3ddc97]" : "border-white";
  let tip: ReactNode = "วางโค้ดให้อยู่ในกรอบ";
  if (last) {
    const bad = last.ok === false;
    tip = (
      <span className="flex items-start justify-center gap-2">
        {bad ? <X aria-hidden className="mt-0.5 size-5 shrink-0" /> : <Check aria-hidden className="mt-0.5 size-5 shrink-0" />}
        <span className="min-w-0">
          <span className="line-clamp-2 font-semibold break-all">{last.text}</span>
          {last.ok !== null && <span className="block text-sm">{bad ? "ไม่ตรงกัน" : `ตรงกัน${last.name ? ` · ${last.name}` : ""}`}</span>}
        </span>
      </span>
    );
  }
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-lg shadow-[0_0_0_100vmax_rgb(0_0_0/.5)]" style={{ width: `${AIM.w * 100}%`, height: `${AIM.h * 100}%` }}>
        <span className={cx("absolute top-0 left-0 size-9 rounded-tl-lg border-t-4 border-l-4", color)} />
        <span className={cx("absolute top-0 right-0 size-9 rounded-tr-lg border-t-4 border-r-4", color)} />
        <span className={cx("absolute bottom-0 left-0 size-9 rounded-bl-lg border-b-4 border-l-4", color)} />
        <span className={cx("absolute right-0 bottom-0 size-9 rounded-br-lg border-r-4 border-b-4", color)} />
        <span className={cx("absolute inset-x-4 top-1/2 h-0.5 -translate-y-1/2 rounded-full", hit ? "bg-[#3ddc97]" : "bg-[#ffd166]")} />
      </div>
      <p className={cx("absolute inset-x-3 bottom-2 mx-auto w-fit max-w-[calc(100%-1.5rem)] rounded-md px-3 py-1.5 text-center text-[0.95rem] text-white", !last ? "bg-black/60" : last.ok === false ? "bg-[#ae2318]" : "bg-[#17683a]")}>
        {tip}
      </p>
    </div>
  );
}
