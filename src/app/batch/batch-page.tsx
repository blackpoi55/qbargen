"use client";

import { ArrowRight, ClipboardPaste, FileDown, FileUp, FolderOpen, ListOrdered, Plus, Save, Trash2 } from "lucide-react";
import Link from "next/link";
import { memo, useMemo, useRef, useState, type ClipboardEvent, type KeyboardEvent } from "react";
import { ImportDialog } from "@/components/import-dialog";
import { Button, buttonClass, cx, Dialog, Field, IconButton, inputClass, Notice, NumberInput, Panel, TextInput, toast } from "@/components/ui";
import { encode } from "@/lib/barcode";
import { analyze, clampQty, MAX_QTY, parseFile, parseJob, parseText, sequence, type Column } from "@/lib/importer";
import type { Item } from "@/lib/label";
import { SAMPLE_ROWS } from "@/lib/sample";
import { downloadBlob } from "@/lib/scanner";
import { blankItem, useStore } from "@/lib/store";
import { getSymbology } from "@/lib/symbologies";

const COLS: { id: Column; label: string; placeholder?: string }[] = [
  { id: "code", label: "รหัส" },
  { id: "name", label: "ชื่อยา" },
  { id: "detail", label: "ความแรง / วิธีใช้" },
  { id: "lot", label: "Lot" },
  { id: "exp", label: "หมดอายุ" },
  { id: "qty", label: "ดวง" },
];
const GRID = "lg:grid-cols-[2.5rem_minmax(9rem,1.2fr)_minmax(10rem,1.6fr)_minmax(10rem,1.6fr)_minmax(5rem,.7fr)_minmax(6rem,.7fr)_5.5rem_2.5rem]";
const CHUNK = 100;

export function BatchPage() {
  const items = useStore((s) => s.items);
  const symbology = useStore((s) => s.design.symbology);
  const ecc = useStore((s) => s.design.ecc);
  const { setItems, addItems } = useStore.getState();
  const [shown, setShown] = useState(CHUNK);
  const [importRows, setImportRows] = useState<string[][] | null>(null);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [seqOpen, setSeqOpen] = useState(false);
  const [clearOpen, setClearOpen] = useState(false);
  const [bulkQty, setBulkQty] = useState(10);
  const table = useRef<HTMLDivElement>(null);

  const total = items.reduce((n, i) => n + i.qty, 0);
  const clashes = useMemo(() => {
    // รหัสเดียวกันแต่ชื่อยาไม่เหมือนกัน เสี่ยงหยิบยาผิด
    const names = new Map<string, Set<string>>();
    for (const i of items) {
      if (!i.code.trim()) continue;
      const set = names.get(i.code.trim()) ?? new Set();
      names.set(i.code.trim(), set.add(i.name.trim().toLowerCase()));
    }
    return [...names].filter(([, v]) => v.size > 1).map(([k]) => k);
  }, [items]);

  async function openFile(file: File | undefined) {
    if (!file) return;
    try {
      if (/\.json$/i.test(file.name)) {
        useStore.getState().loadJob(parseJob(await file.text(), blankItem));
        toast("เปิดไฟล์งานแล้ว");
        return;
      }
      const rows = await parseFile(file);
      const { rows: filled, hasHeader } = analyze(rows);
      if (!filled.length) throw new Error("ไฟล์นี้ไม่มีข้อมูล");
      if (hasHeader && filled.length === 1) throw new Error("แผ่นแรกมีแต่หัวตาราง กรอกรายการตั้งแต่แถวที่ 2 แล้วบันทึกก่อนนำเข้า");
      setImportRows(rows);
    } catch (e) {
      toast(e instanceof Error ? e.message : "เปิดไฟล์ไม่ได้", true);
    }
  }

  async function getTemplate() {
    try {
      const res = await fetch("/qbargen-template.xlsx");
      if (!res.ok) throw new Error();
      downloadBlob(await res.arrayBuffer(), "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "ต้นแบบรายการป้ายยา.xlsx");
    } catch {
      toast("โหลดไฟล์ต้นแบบไม่สำเร็จ ลองใหม่อีกครั้ง", true);
    }
  }

  function saveJob() {
    const { items, design, sheet } = useStore.getState();
    const day = new Date().toLocaleDateString("sv-SE");
    downloadBlob(JSON.stringify({ app: "qbargen", version: 1, items, design, sheet }, null, 2), "application/json", `ป้ายยา-${day}.json`);
  }

  function focusCell(row: number, col: number) {
    requestAnimationFrame(() => table.current?.querySelector<HTMLInputElement>(`[data-cell="${row}-${col}"]`)?.focus());
  }

  function onKey(e: KeyboardEvent, row: number, col: number) {
    if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
    e.preventDefault();
    // อ่านจำนวนล่าสุดจาก store เพราะแถวถูก memo ไว้
    if (row === useStore.getState().items.length - 1) addItems([blankItem()]);
    setShown((n) => (row + 1 >= n ? n + CHUNK : n));
    focusCell(row + 1, col);
  }

  /** วางหลายช่องจาก Excel ลงตารางตรง ๆ */
  function onPaste(e: ClipboardEvent, row: number, col: number) {
    const text = e.clipboardData.getData("text/plain");
    if (!/[\t\n]/.test(text.replace(/\r?\n$/, ""))) return;
    e.preventDefault();
    const rows = parseText(text);
    if (analyze(rows).hasHeader) {
      setImportRows(rows);
      return;
    }
    const next = [...useStore.getState().items];
    rows.forEach((r, ri) => {
      const at = row + ri;
      const patch: Partial<Item> = {};
      r.forEach((v, ci) => {
        const c = COLS[col + ci]?.id;
        if (c === "qty") patch.qty = clampQty(v);
        else if (c) patch[c] = v.trim();
      });
      next[at] = next[at] ? { ...next[at], ...patch } : blankItem(patch);
    });
    setItems(next);
    toast(`วาง ${rows.length} แถวแล้ว`);
  }

  const fileInput = (
    <input
      type="file"
      accept=".xlsx,.csv,.tsv,.txt,.json"
      className="sr-only"
      onChange={(e) => {
        openFile(e.target.files?.[0]);
        e.target.value = "";
      }}
    />
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">รายการป้ายยา</h1>
        <div className="flex flex-wrap gap-2">
          <label className={buttonClass("outline", "relative has-focus-visible:outline-2")}>
            <FolderOpen className="size-5" /> เปิดไฟล์งาน {fileInput}
          </label>
          <Button onClick={saveJob} disabled={!items.length}>
            <Save className="size-5" /> บันทึกไฟล์งาน
          </Button>
        </div>
      </div>

      <div className="grid gap-2 sm:grid-cols-3">
        <label className={buttonClass("outline", "relative min-h-12 has-focus-visible:outline-2")}>
          <FileUp className="size-5" /> นำเข้า Excel / CSV {fileInput}
        </label>
        <Button className="min-h-12" onClick={() => setPasteOpen(true)}>
          <ClipboardPaste className="size-5" /> วางจาก Excel
        </Button>
        <Button className="min-h-12" onClick={() => setSeqOpen(true)}>
          <ListOrdered className="size-5" /> รันเลขอัตโนมัติ
        </Button>
      </div>
      <p className="text-mute flex flex-wrap items-center gap-x-2 text-[0.95rem]">
        ยังไม่มีไฟล์ Excel?
        <Button variant="ghost" onClick={getTemplate}><FileDown className="size-5" /> โหลดไฟล์ต้นแบบ</Button>
        <span>กรอกตามช่องแล้วกดนำเข้า ระบบจับคู่คอลัมน์ให้เอง</span>
      </p>

      {clashes.length > 0 && (
        <Notice tone="bad">รหัสเดียวกันแต่ชื่อยาต่างกัน: {clashes.slice(0, 5).join(", ")}{clashes.length > 5 && ` และอีก ${clashes.length - 5} รหัส`}</Notice>
      )}

      {items.length === 0 ? (
        <Panel className="py-12 text-center">
          <p className="text-lg font-medium">ยังไม่มีรายการ</p>
          <p className="text-mute mx-auto mt-1 max-w-md">พิมพ์ทีละรายการ หรือใช้ปุ่มด้านบนเพื่อนำเข้าทีละหลายรายการ</p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <Button variant="primary" onClick={() => { setItems([blankItem()]); focusCell(0, 0); }}>
              <Plus className="size-5" /> เพิ่มรายการแรก
            </Button>
            <Button onClick={() => setItems(SAMPLE_ROWS.map(([code, name]) => blankItem({ code, name, qty: 10 })))}>ลองใช้ข้อมูลตัวอย่าง</Button>
          </div>
        </Panel>
      ) : (
        <Panel className="p-0! md:p-0!">
          <div ref={table}>
            <div className={cx("text-mute border-line hidden gap-2 border-b px-3 py-2.5 text-sm font-medium lg:grid", GRID)} aria-hidden>
              <span />
              {COLS.map((c) => <span key={c.id}>{c.label}</span>)}
            </div>
            <ol>
              {items.slice(0, shown).map((item, row) => (
                <Row key={item.id} item={item} row={row} error={codeError(symbology, item.code, ecc)} onKey={onKey} onPaste={onPaste} />
              ))}
            </ol>
          </div>
          <div className="border-line flex flex-wrap items-center gap-x-4 gap-y-3 border-t p-3">
            <Button variant="ghost" onClick={() => { addItems([blankItem()]); setShown((n) => Math.max(n, items.length + 1)); focusCell(items.length, 0); }}>
              <Plus className="size-5" /> เพิ่มรายการ
            </Button>
            {items.length > shown && (
              <Button variant="ghost" onClick={() => setShown((n) => n + CHUNK)}>แสดงเพิ่ม (เหลือ {items.length - shown})</Button>
            )}
            <div className="flex items-center gap-2 sm:ml-auto">
              <span className="text-mute text-sm">ทุกรายการ</span>
              <NumberInput aria-label="จำนวนดวงของทุกรายการ" className="w-24" value={bulkQty} min={0} max={MAX_QTY} onChange={setBulkQty} />
              <Button onClick={() => setItems(items.map((i) => ({ ...i, qty: bulkQty })))}>ตั้งเป็น {bulkQty} ดวง</Button>
            </div>
            <Button variant="danger" onClick={() => setClearOpen(true)}>ล้างทั้งหมด</Button>
          </div>
        </Panel>
      )}

      {items.length > 0 && (
        <div className="border-line bg-panel sticky bottom-[4.25rem] flex flex-wrap items-center justify-between gap-3 rounded-lg border px-4 py-2 shadow-sm md:bottom-4 md:py-3">
          <p className="tabular-nums">
            <strong className="font-semibold">{items.length.toLocaleString()}</strong> รายการ รวม <strong className="font-semibold">{total.toLocaleString()}</strong> ดวง
          </p>
          <Link href="/print" className={buttonClass("primary")}>
            <span>ต่อไป: จัดหน้า<span className="hidden sm:inline">และออก PDF</span></span> <ArrowRight className="size-5" />
          </Link>
        </div>
      )}

      {importRows && <ImportDialog key={importRows.length} rows={importRows} onClose={() => setImportRows(null)} />}
      <PasteDialog open={pasteOpen} onClose={() => setPasteOpen(false)} onRows={(r) => { setPasteOpen(false); setImportRows(r); }} />
      <SequenceDialog open={seqOpen} onClose={() => setSeqOpen(false)} />
      <Dialog open={clearOpen} onClose={() => setClearOpen(false)} title="ล้างรายการทั้งหมด?">
        <p>รายการทั้ง {items.length} รายการจะถูกลบออกจากเครื่องนี้ เรียกคืนไม่ได้</p>
        <div className="mt-5 flex justify-end gap-2">
          <Button onClick={() => setClearOpen(false)}>ยกเลิก</Button>
          <Button className="border-bad text-bad" onClick={() => { setItems([]); setClearOpen(false); }}>ล้างรายการ</Button>
        </div>
      </Dialog>
    </div>
  );
}

function codeError(symbology: Parameters<typeof encode>[0], code: string, ecc: Parameters<typeof encode>[2]): string | null {
  if (!code.trim()) return "ยังไม่ได้ใส่รหัส";
  const r = encode(symbology, code, ecc);
  return r.ok ? null : `${getSymbology(symbology).label}: ${r.error}`;
}

interface RowProps {
  item: Item;
  row: number;
  error: string | null;
  onKey: (e: KeyboardEvent, row: number, col: number) => void;
  onPaste: (e: ClipboardEvent, row: number, col: number) => void;
}

const Row = memo(
  function Row({ item, row, error, onKey, onPaste }: RowProps) {
    const { updateItem, removeItem } = useStore.getState();
    const touched = !!(item.code || item.name);
    return (
      <li className={cx("border-line relative grid grid-cols-2 gap-2 border-b px-3 py-3 last:border-b-0 lg:items-start lg:py-2", GRID)}>
        <span className="text-mute col-span-2 pt-2 text-sm tabular-nums lg:col-span-1">
          <span className="lg:hidden">รายการที่ </span>{row + 1}
        </span>
        {COLS.map((c, col) => (
          <label key={c.id} className={cx("min-w-0", (c.id === "name" || c.id === "detail" || c.id === "code") && "col-span-2 lg:col-span-1")}>
            <span className="text-mute mb-0.5 block text-sm lg:sr-only">{c.label}</span>
            {c.id === "qty" ? (
              <QtyInput item={item} cell={`${row}-${col}`} onKey={(e) => onKey(e, row, col)} onPaste={(e) => onPaste(e, row, col)} />
            ) : (
              <input
                data-cell={`${row}-${col}`}
                value={item[c.id]}
                onChange={(e) => updateItem(item.id, { [c.id]: e.target.value })}
                onKeyDown={(e) => onKey(e, row, col)}
                onPaste={(e) => onPaste(e, row, col)}
                autoComplete="off"
                spellCheck={false}
                aria-invalid={c.id === "code" && touched && !!error}
                className={cx(inputClass, c.id === "code" && touched && error && "border-bad")}
              />
            )}
            {c.id === "code" && touched && error && <span className="text-bad mt-0.5 block text-sm leading-snug">{error}</span>}
          </label>
        ))}
        <IconButton label={`ลบรายการที่ ${row + 1}`} className="hover:text-bad absolute top-1 right-1 lg:static" onClick={() => removeItem(item.id)}>
          <Trash2 className="size-5" />
        </IconButton>
      </li>
    );
  },
  // ตัวจัดการอ่านค่าล่าสุดจาก store จึงเทียบเฉพาะข้อมูลของแถว
  (a, b) => a.item === b.item && a.row === b.row && a.error === b.error,
);

function QtyInput({ item, cell, onKey, onPaste }: { item: Item; cell: string; onKey: (e: KeyboardEvent) => void; onPaste: (e: ClipboardEvent) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <input
      data-cell={cell}
      inputMode="numeric"
      value={draft ?? item.qty}
      onChange={(e) => {
        const v = e.target.value.replace(/\D/g, "");
        setDraft(v);
        if (v) useStore.getState().updateItem(item.id, { qty: clampQty(v) });
      }}
      onBlur={() => setDraft(null)}
      onKeyDown={onKey}
      onPaste={onPaste}
      className={cx(inputClass, "text-right tabular-nums")}
    />
  );
}

function PasteDialog({ open, onClose, onRows }: { open: boolean; onClose: () => void; onRows: (r: string[][]) => void }) {
  const [text, setText] = useState("");
  const rows = parseText(text);
  return (
    <Dialog open={open} onClose={onClose} title="วางจาก Excel" wide>
      <Field label="คัดลอกตารางจาก Excel หรือ Google Sheets แล้ววางที่นี่" hint="วางรหัสอย่างเดียว บรรทัดละรหัสก็ได้">
        <textarea value={text} onChange={(e) => setText(e.target.value)} rows={9} autoFocus spellCheck={false}
          placeholder={"1004-087-0222\tCLIP 9 VITALITEC MICRO\t10\n1004-087-1483\tClick'a V Plus\t10"}
          className="border-field bg-panel placeholder:text-field w-full rounded-md border px-3 py-2 text-base whitespace-pre" />
      </Field>
      <div className="mt-4 flex justify-end gap-2">
        <Button onClick={onClose}>ยกเลิก</Button>
        <Button variant="primary" disabled={!rows.length} onClick={() => { onRows(rows); setText(""); }}>ตรวจข้อมูล {rows.length > 0 && `${rows.length} แถว`}</Button>
      </div>
    </Dialog>
  );
}

function SequenceDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [o, setO] = useState({ prefix: "OR-", start: 1, digits: 4, suffix: "", count: 20, step: 1 });
  const [name, setName] = useState("");
  const list = sequence(o);
  return (
    <Dialog open={open} onClose={onClose} title="รันเลขอัตโนมัติ">
      <div className="grid grid-cols-2 gap-4">
        <Field label="ข้อความนำหน้า"><TextInput value={o.prefix} onChange={(e) => setO({ ...o, prefix: e.target.value })} /></Field>
        <Field label="ข้อความต่อท้าย"><TextInput value={o.suffix} onChange={(e) => setO({ ...o, suffix: e.target.value })} /></Field>
        <Field label="เริ่มที่"><NumberInput value={o.start} min={0} max={999999999} onChange={(start) => setO({ ...o, start })} /></Field>
        <Field label="จำนวนหลัก"><NumberInput value={o.digits} min={1} max={12} onChange={(digits) => setO({ ...o, digits })} /></Field>
        <Field label="เพิ่มทีละ"><NumberInput value={o.step} min={1} max={1000} onChange={(step) => setO({ ...o, step })} /></Field>
        <Field label="กี่รหัส"><NumberInput value={o.count} min={1} max={5000} onChange={(count) => setO({ ...o, count })} /></Field>
        <Field label="ชื่อบนป้าย (ไม่บังคับ)" className="col-span-2"><TextInput value={name} onChange={(e) => setName(e.target.value)} /></Field>
      </div>
      <p className="text-mute mt-4 break-all">{list[0]}{list.length > 1 && ` ถึง ${list[list.length - 1]}`}</p>
      <div className="mt-5 flex justify-end gap-2">
        <Button onClick={onClose}>ยกเลิก</Button>
        <Button variant="primary" onClick={() => { useStore.getState().addItems(list.map((code) => blankItem({ code, name }))); toast(`เพิ่ม ${list.length} รหัสแล้ว`); onClose(); }}>
          เพิ่ม {list.length} รหัส
        </Button>
      </div>
    </Dialog>
  );
}
