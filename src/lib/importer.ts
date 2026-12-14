import Papa from "papaparse";
import { DEFAULT_DESIGN, DEFAULT_SHEET } from "./templates";
import type { Item } from "./label";
import type { Job } from "./store";
import { isSymbologyId } from "./symbologies";

export type Column = "code" | "name" | "detail" | "lot" | "exp" | "qty";

export const COLUMNS: { id: Column; label: string; match: RegExp }[] = [
  { id: "qty", label: "จำนวนดวง", match: /^(qty|quantity|จำนวน|ดวง|copies|count)/i },
  { id: "exp", label: "วันหมดอายุ", match: /(exp|หมดอายุ)/i },
  { id: "lot", label: "Lot", match: /(lot|batch|ล็อต|รุ่นผลิต)/i },
  { id: "detail", label: "ความแรง/วิธีใช้", match: /(detail|strength|dose|dosage|usage|ความแรง|ขนาด|วิธีใช้|รายละเอียด|หมายเหตุ)/i },
  { id: "name", label: "ชื่อยา", match: /(name|ชื่อ|รายการ|drug|description|item)/i },
  { id: "code", label: "รหัส", match: /(code|รหัส|barcode|sku|id$|บาร์โค้ด)/i },
];

export type Mapping = Partial<Record<Column, number>>;

export interface ParsedTable {
  rows: string[][];
  hasHeader: boolean;
  mapping: Mapping;
}

/** เดาว่าคอลัมน์ไหนคืออะไรจากหัวตาราง ถ้าไม่มีหัวตารางใช้ลำดับ รหัส, ชื่อ, รายละเอียด, ... */
export function analyze(rows: string[][]): ParsedTable {
  const clean = rows.map((r) => r.map((c) => (c ?? "").toString().trim())).filter((r) => r.some(Boolean));
  const mapping: Mapping = {};
  const head = clean[0] ?? [];
  // หัวตารางต้องไม่มีตัวเลข เช่น "ชื่อยา", "Code"
  const looksHeader = head.some(Boolean) && head.every((c) => !/\d/.test(c));
  if (looksHeader) {
    const used = new Set<number>();
    for (const col of COLUMNS) {
      const i = head.findIndex((h, n) => !used.has(n) && col.match.test(h));
      if (i >= 0) {
        mapping[col.id] = i;
        used.add(i);
      }
    }
  }
  const hasHeader = looksHeader && Object.keys(mapping).length > 0;
  if (!hasHeader) {
    const width = Math.max(0, ...clean.map((r) => r.length));
    if (width === 1) mapping.code = 0;
    else {
      mapping.code = 0;
      mapping.name = 1;
      // คอลัมน์สุดท้ายเป็นเลขน้อย ๆ ล้วน น่าจะเป็นจำนวนดวง
      const last = width - 1;
      const numeric = last >= 2 && clean.every((r) => /^\d{1,4}$/.test(r[last] ?? ""));
      if (numeric) mapping.qty = last;
      (["detail", "lot", "exp"] as Column[]).forEach((c, i) => {
        const at = i + 2;
        if (at < (numeric ? last : width)) mapping[c] = at;
      });
    }
  }
  return { rows: clean, hasHeader, mapping };
}

export const MAX_QTY = 5000;
export const clampQty = (v: unknown, fallback = 1) => {
  const n = Math.floor(Number(String(v ?? "").replace(/,/g, "")));
  return Number.isFinite(n) && n >= 0 && String(v ?? "").trim() !== "" ? Math.min(n, MAX_QTY) : fallback;
};

export function toItems(t: ParsedTable, makeItem: (p: Partial<Item>) => Item, defaultQty: number): Item[] {
  const get = (r: string[], c: Column) => (t.mapping[c] === undefined ? "" : (r[t.mapping[c]!] ?? ""));
  return t.rows
    .slice(t.hasHeader ? 1 : 0)
    .map((r) =>
      makeItem({
        code: get(r, "code"), name: get(r, "name"), detail: get(r, "detail"), lot: get(r, "lot"), exp: get(r, "exp"),
        qty: clampQty(get(r, "qty"), defaultQty),
      }),
    )
    .filter((i) => i.code || i.name);
}

export const parseText = (text: string): string[][] =>
  Papa.parse<string[]>(text.replace(/^﻿/, ""), { delimiter: text.includes("\t") ? "\t" : "", skipEmptyLines: true }).data;

/** CSV จาก Excel ไทยมักเป็น windows-874 ไม่ใช่ UTF-8 */
export function decodeText(buf: ArrayBuffer): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(buf);
  } catch {
    return new TextDecoder("windows-874").decode(buf);
  }
}

function cell(v: unknown): string {
  if (v == null) return "";
  if (v instanceof Date) {
    const p = (n: number) => String(n).padStart(2, "0");
    return `${p(v.getUTCDate())}/${p(v.getUTCMonth() + 1)}/${v.getUTCFullYear()}`;
  }
  return String(v);
}

export async function parseFile(file: File): Promise<string[][]> {
  if (/\.xlsx$/i.test(file.name)) {
    const { readSheet } = await import("read-excel-file/browser");
    return (await readSheet(file)).map((r) => r.map(cell));
  }
  if (/\.xls$/i.test(file.name)) throw new Error("ไฟล์ .xls รุ่นเก่ายังไม่รองรับ ให้บันทึกเป็น .xlsx ก่อน");
  return parseText(decodeText(await file.arrayBuffer()));
}

/** รันเลข: prefix + เลขเติมศูนย์ + suffix */
export function sequence(o: { prefix: string; start: number; digits: number; suffix: string; count: number; step: number }): string[] {
  return Array.from({ length: Math.min(Math.max(0, o.count), 5000) }, (_, i) =>
    `${o.prefix}${String(o.start + i * o.step).padStart(o.digits, "0")}${o.suffix}`,
  );
}

/** อ่านไฟล์งาน ตรวจชนิดข้อมูลทุกช่อง ไม่เชื่อไฟล์จากภายนอกตรง ๆ */
export function parseJob(json: string, makeItem: (p: Partial<Item>) => Item): Job {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    throw new Error("ไฟล์นี้ไม่ใช่ไฟล์งานของ QBarGen");
  }
  const o = raw as { app?: unknown; items?: unknown; design?: unknown; sheet?: unknown };
  if (o?.app !== "qbargen" || !Array.isArray(o.items)) throw new Error("ไฟล์นี้ไม่ใช่ไฟล์งานของ QBarGen");
  const str = (v: unknown) => (typeof v === "string" || typeof v === "number" ? String(v) : "");
  const items = (o.items as Record<string, unknown>[]).map((i) =>
    makeItem({ code: str(i?.code), name: str(i?.name), detail: str(i?.detail), lot: str(i?.lot), exp: str(i?.exp), qty: clampQty(i?.qty) }),
  );
  const design = sameTypes(DEFAULT_DESIGN, o.design);
  if (!isSymbologyId(design.symbology)) design.symbology = DEFAULT_DESIGN.symbology;
  if (!["sarabun", "plex", "kanit"].includes(design.font)) design.font = DEFAULT_DESIGN.font;
  if (!/^#[0-9a-f]{6}$/i.test(design.ink)) design.ink = DEFAULT_DESIGN.ink;
  const sheet = sameTypes(DEFAULT_SHEET, o.sheet);
  sheet.cols = Math.min(30, Math.max(1, Math.round(sheet.cols)));
  sheet.rows = Math.min(60, Math.max(1, Math.round(sheet.rows)));
  return { items, design, sheet };
}

function sameTypes<T extends object>(base: T, given: unknown): T {
  const out = { ...base };
  const g = (given ?? {}) as Record<string, unknown>;
  for (const k of Object.keys(base) as (keyof T & string)[]) {
    if (typeof g[k] === typeof base[k] && (typeof g[k] !== "number" || Number.isFinite(g[k]))) out[k] = g[k] as T[typeof k];
  }
  return out;
}
