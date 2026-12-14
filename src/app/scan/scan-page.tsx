"use client";

import { Camera, Check, FileDown, ImageUp, Keyboard, Trash2, X } from "lucide-react";
import Papa from "papaparse";
import { useEffect, useMemo, useRef, useState } from "react";
import { Button, buttonClass, cx, Field, Notice, Panel, Segmented, TextInput, toast } from "@/components/ui";
import { encode } from "@/lib/barcode";
import { fixThaiLayout } from "@/lib/keyboard";
import type { Item } from "@/lib/label";
import { downloadBlob, scanPhoto } from "@/lib/scanner";
import { useStore, type ScanRecord } from "@/lib/store";
import { matchesScan } from "@/lib/symbologies";
import { CameraScanner } from "./camera";

type Source = ScanRecord["source"];
type Target = "none" | "items" | "one";

let audio: AudioContext | undefined;
/** iOS ยอมให้มีเสียงเฉพาะเมื่อเริ่มจากการกดปุ่ม จึงเรียกตอนกดเปิดกล้อง */
function unlockAudio() {
  try {
    audio ??= new AudioContext();
    void audio.resume();
  } catch { /* ไม่มีเสียงก็ใช้งานต่อได้ */ }
}
function beep(ok: boolean) {
  try {
    unlockAudio();
    if (!audio) return;
    const t = audio.currentTime;
    for (const at of ok ? [0] : [0, 0.18]) {
      const o = audio.createOscillator();
      const g = audio.createGain();
      o.frequency.value = ok ? 1320 : 260;
      g.gain.setValueAtTime(0.12, t + at);
      g.gain.exponentialRampToValueAtTime(0.001, t + at + 0.14);
      o.connect(g).connect(audio.destination);
      o.start(t + at);
      o.stop(t + at + 0.15);
    }
  } catch { /* ไม่มีเสียงก็ใช้งานต่อได้ */ }
  navigator.vibrate?.(ok ? 60 : [80, 60, 80]);
}

export function ScanPage() {
  const items = useStore((s) => s.items);
  const design = useStore((s) => s.design);
  const scans = useStore((s) => s.scans);
  const { addScan, clearScans } = useStore.getState();
  const [source, setSource] = useState<Source>("camera");
  const [target, setTarget] = useState<Target>(items.length ? "items" : "none");
  const [expected, setExpected] = useState("");

  const list = useMemo(() => {
    const unique = new Map<string, { item: Item; value: string }>();
    for (const item of items) {
      const code = item.code.trim();
      if (!code || unique.has(code)) continue;
      const e = encode(design.symbology, code, design.ecc);
      unique.set(code, { item, value: e.ok ? e.code.value : code });
    }
    return [...unique.values()];
  }, [items, design.symbology, design.ecc]);

  const find = (text: string) => list.find((l) => matchesScan(design.symbology, l.value, text) || l.item.code.trim() === text.trim());

  function judge(text: string): { ok: boolean | null; name: string } {
    if (target === "one" && expected.trim()) return { ok: text.trim() === expected.trim(), name: "" };
    if (target === "items" && list.length) {
      const hit = find(text);
      return { ok: !!hit, name: hit?.item.name ?? "" };
    }
    return { ok: null, name: "" };
  }

  function record(text: string, format: string, from: Source) {
    const r = judge(text);
    addScan({ text, format, source: from, ...r });
    beep(r.ok !== false);
    return r;
  }

  function fromUsb(raw: string) {
    let text = raw;
    if (judge(raw).ok !== true) {
      const f = fixThaiLayout(raw);
      // ถ้าเลือกไม่เทียบ ให้เดาว่าเป็นแป้นไทยเฉพาะเมื่อแปลงแล้วไม่เหลืออักษรไทย
      if (f.fixed && (judge(f.text).ok === true || !/[฀-๿]/.test(f.text))) {
        text = f.text;
        toast("แป้นพิมพ์เป็นภาษาไทยอยู่ แปลงรหัสกลับให้แล้ว");
      }
    }
    record(text, "USB", "usb");
  }

  const passed = new Set(scans.filter((s) => s.ok).map((s) => find(s.text)?.item.code.trim()).filter(Boolean));

  function exportCsv() {
    const csv = Papa.unparse({
      fields: ["เวลา", "ข้อมูลที่อ่านได้", "ชนิด", "วิธีสแกน", "ผลเทียบ", "ชื่อยา"],
      data: scans.map((s) => [new Date(s.at).toLocaleString("th-TH"), s.text, s.format, SOURCE[s.source], s.ok === null ? "" : s.ok ? "ตรง" : "ไม่ตรง", s.name]),
    }, { escapeFormulae: true });
    downloadBlob("﻿" + csv, "text/csv;charset=utf-8", "ผลทดสอบสแกน.csv");
  }

  return (
    <div className="grid gap-5 lg:grid-cols-2 lg:items-start">
      <h1 className="sr-only">ทดสอบสแกน</h1>
      <div className="min-w-0 space-y-5">
        <Panel>
          <Segmented hideLabel label="วิธีสแกน" value={source} onChange={setSource}
            options={[
              { id: "camera", label: <><Camera aria-hidden className="size-5" /> กล้อง</> },
              { id: "image", label: <><ImageUp aria-hidden className="size-5" /> รูปภาพ</> },
              { id: "usb", label: <><Keyboard aria-hidden className="size-5" /> เครื่องยิง</> },
            ]} />
          <div className="mt-4">
            {source === "camera" && <CameraScanner onStart={unlockAudio} onFound={(r) => record(r.text, r.format, "camera")} />}
            {source === "image" && <ImageScanner onFound={(t, f) => record(t, f, "image")} />}
            {source === "usb" && <UsbScanner onScan={fromUsb} />}
          </div>
        </Panel>
        <Panel title="เทียบผลกับ">
          <Segmented hideLabel label="เทียบผลกับ" value={target} onChange={setTarget}
            options={[{ id: "none", label: "ไม่เทียบ" }, { id: "items", label: `รายการป้าย (${list.length})` }, { id: "one", label: "รหัสที่ระบุ" }]} />
          {target === "one" && <Field label="รหัสที่ถูกต้อง" className="mt-3"><TextInput value={expected} onChange={(e) => setExpected(e.target.value)} autoComplete="off" spellCheck={false} /></Field>}
          {target === "items" && (list.length === 0 ? <p className="text-mute mt-3">ยังไม่มีรายการในหน้าสร้างหลายชุด</p> : (
            <div className="mt-3">
              <p className="tabular-nums">สแกนตรงแล้ว <strong className="font-semibold">{passed.size}</strong> จาก {list.length} รหัส</p>
              <ul className="mt-2 max-h-72 space-y-1 overflow-auto">
                {list.slice(0, 300).map(({ item }) => {
                  const ok = passed.has(item.code.trim());
                  return (
                    <li key={item.id} className="flex items-start gap-2 py-0.5">
                      <span className={cx("mt-0.5 grid size-5 shrink-0 place-items-center rounded-full", ok ? "bg-good text-panel" : "border-field border")}>{ok && <Check aria-label="สแกนแล้ว" className="size-3.5" />}</span>
                      <span className="min-w-0"><span className="tabular-nums">{item.code}</span> <span className="text-mute">{item.name}</span></span>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </Panel>
      </div>

      <div className="min-w-0 space-y-5">
        <Latest scan={scans[0]} />
        <Panel title="ประวัติ"
          action={scans.length > 0 && (
            <div className="flex gap-1">
              <Button variant="ghost" onClick={exportCsv}><FileDown className="size-5" /> CSV</Button>
              <Button variant="danger" onClick={clearScans}><Trash2 className="size-5" /> ล้าง</Button>
            </div>
          )}>
          {scans.length === 0 ? <p className="text-mute">ผลที่สแกนจะเรียงไว้ที่นี่</p> : (
            <ol className="divide-line max-h-[28rem] divide-y overflow-auto">
              {scans.slice(0, 200).map((s) => (
                <li key={s.id} className="flex items-start gap-3 py-2">
                  <Verdict ok={s.ok} />
                  <div className="min-w-0 flex-1">
                    <p className="font-medium break-all">{s.text}</p>
                    <p className="text-mute text-sm">{[s.name, s.format, SOURCE[s.source]].filter(Boolean).join(" · ")}</p>
                  </div>
                  <time className="text-mute text-sm tabular-nums">{new Date(s.at).toLocaleTimeString("th-TH")}</time>
                </li>
              ))}
            </ol>
          )}
        </Panel>
      </div>
    </div>
  );
}

const SOURCE: Record<Source, string> = { camera: "กล้อง", image: "รูปภาพ", usb: "เครื่องยิง" };

function Verdict({ ok }: { ok: boolean | null }) {
  if (ok === null) return <span className="bg-canvas mt-0.5 size-6 shrink-0 rounded-full" />;
  return (
    <span className={cx("mt-0.5 grid size-6 shrink-0 place-items-center rounded-full text-panel", ok ? "bg-good" : "bg-bad")}>
      {ok ? <Check aria-label="ตรง" className="size-4" /> : <X aria-label="ไม่ตรง" className="size-4" />}
    </span>
  );
}

function Latest({ scan }: { scan: ScanRecord | undefined }) {
  const tone = !scan || scan.ok === null ? "border-line bg-panel" : scan.ok ? "border-good bg-good-soft text-good" : "border-bad bg-bad-soft text-bad";
  return (
    <section aria-live="assertive" className={cx("min-h-36 rounded-lg border p-5", tone)}>
      {!scan ? <p className="text-mute grid min-h-24 place-items-center text-center">ยังไม่มีผลสแกน</p> : (
        <>
          <p className="text-lg font-semibold">{scan.ok === null ? "อ่านได้" : scan.ok ? "ตรงกับรายการ" : "ไม่ตรงกับรายการ"}</p>
          <p className="mt-1 text-2xl font-semibold break-all">{scan.text}</p>
          <p className="mt-1">{[scan.name, scan.format].filter(Boolean).join(" · ")}</p>
        </>
      )}
    </section>
  );
}

function ImageScanner({ onFound }: { onFound: (text: string, format: string) => void }) {
  const [busy, setBusy] = useState(false);
  const [misses, setMisses] = useState<string[]>([]);
  const [over, setOver] = useState(false);
  const handler = useRef<(f: Iterable<File>) => void>(() => {});

  async function scan(files: Iterable<File>) {
    setBusy(true);
    const bad: string[] = [];
    for (const f of files) {
      try {
        const { sure, unsure } = await scanPhoto(f);
        if (!sure.length) bad.push(unsure ? `${f.name}: ภาพไม่ชัดพอ อ่านได้ไม่ตรงกัน ให้ถ่ายใกล้ขึ้นหรือใช้ไฟช่วย` : `${f.name}: ไม่พบโค้ด`);
        else if (unsure) bad.push(`${f.name}: มีอีก ${unsure} โค้ดที่ไม่ชัดพอ`);
        sure.forEach((r) => onFound(r.text, r.format));
      } catch {
        bad.push(`${f.name}: เปิดรูปไม่ได้`);
      }
    }
    setMisses(bad);
    setBusy(false);
  }
  useEffect(() => { handler.current = scan; });
  useEffect(() => {
    const paste = (e: ClipboardEvent) => {
      const files = [...(e.clipboardData?.files ?? [])].filter((f) => f.type.startsWith("image/"));
      if (files.length) handler.current(files);
    };
    window.addEventListener("paste", paste);
    return () => window.removeEventListener("paste", paste);
  }, []);

  return (
    <div className="space-y-3">
      <div
        onDragOver={(e) => { e.preventDefault(); setOver(true); }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); scan([...e.dataTransfer.files]); }}
        className={cx("grid min-h-64 place-items-center rounded-md border-2 border-dashed p-6 text-center", over ? "border-brand bg-brand-soft" : "border-field")}>
        <div>
          <label className={buttonClass("primary", "relative min-h-12 has-focus-visible:outline-2")}>
            <ImageUp className="size-5" /> {busy ? "กำลังอ่าน…" : "เลือกรูปภาพ"}
            <input type="file" accept="image/*" multiple className="sr-only" disabled={busy}
              onChange={(e) => { scan([...(e.target.files ?? [])]); e.target.value = ""; }} />
          </label>
          <p className="text-mute mt-3">ลากรูปมาวาง หรือกด Ctrl+V ก็ได้ รูปเดียวมีหลายโค้ดได้</p>
        </div>
      </div>
      {misses.map((m) => <Notice key={m} tone="bad">{m}</Notice>)}
    </div>
  );
}

function UsbScanner({ onScan }: { onScan: (text: string) => void }) {
  const [text, setText] = useState("");
  return (
    <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); if (text.trim()) onScan(text.trim()); setText(""); }}>
      <Field label="คลิกช่องนี้ แล้วยิงบาร์โค้ด" hint="เครื่องยิงส่วนใหญ่กด Enter ให้เอง ถ้าไม่ ให้กดปุ่มบันทึกผล">
        <TextInput value={text} onChange={(e) => setText(e.target.value)} autoFocus autoComplete="off" spellCheck={false} className="min-h-14 text-xl" />
      </Field>
      <Button type="submit" variant="primary" disabled={!text.trim()}>บันทึกผล</Button>
    </form>
  );
}
