"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { Item, LabelDesign } from "./label";
import type { SheetSettings } from "./sheet";
import { DEFAULT_SINGLE, type SingleDesign } from "./single";
import { applyTemplate, DEFAULT_DESIGN, DEFAULT_SHEET, TEMPLATES } from "./templates";

export interface SavedTemplate {
  id: string;
  name: string;
  design: LabelDesign;
  sheet: SheetSettings;
}

export interface ScanRecord {
  id: string;
  at: number;
  text: string;
  format: string;
  source: "camera" | "image" | "usb";
  /** null = ไม่ได้เทียบกับอะไร */
  ok: boolean | null;
  name: string;
}

interface State {
  items: Item[];
  design: LabelDesign;
  sheet: SheetSettings;
  templateId: string | null;
  saved: SavedTemplate[];
  single: SingleDesign;
  scans: ScanRecord[];

  setItems(items: Item[]): void;
  updateItem(id: string, patch: Partial<Item>): void;
  addItems(items: Item[]): void;
  removeItem(id: string): void;
  setDesign(patch: Partial<LabelDesign>): void;
  setSheet(patch: Partial<SheetSettings>): void;
  chooseTemplate(id: string): void;
  saveTemplate(name: string): void;
  deleteTemplate(id: string): void;
  setSingle(patch: Partial<SingleDesign>): void;
  addScan(r: Omit<ScanRecord, "id" | "at">): void;
  clearScans(): void;
  loadJob(job: Job): void;
}

export interface Job {
  items: Item[];
  design: LabelDesign;
  sheet: SheetSettings;
}

let seq = 0;
export const newId = () => `${Date.now().toString(36)}${(seq++).toString(36)}`;

export const blankItem = (patch: Partial<Item> = {}): Item => ({
  id: newId(), code: "", name: "", detail: "", lot: "", exp: "", qty: 1, ...patch,
});

let warnFull: (() => void) | undefined;
/** แจ้งเมื่อพื้นที่เก็บของเบราว์เซอร์เต็ม */
export const onStorageFull = (fn: () => void) => { warnFull = fn; };

const storage = createJSONStorage<Partial<State>>(() => ({
  getItem: (k) => localStorage.getItem(k),
  removeItem: (k) => localStorage.removeItem(k),
  setItem: (k, v) => {
    try {
      localStorage.setItem(k, v);
    } catch {
      warnFull?.();
    }
  },
}));

export const STORE_KEY = "qbargen";

export const useStore = create<State>()(
  persist(
    (set) => ({
      items: [],
      design: DEFAULT_DESIGN,
      sheet: DEFAULT_SHEET,
      templateId: "a4-2x5",
      saved: [],
      single: DEFAULT_SINGLE,
      scans: [],

      setItems: (items) => set({ items }),
      updateItem: (id, patch) => set((s) => ({ items: s.items.map((i) => (i.id === id ? { ...i, ...patch } : i)) })),
      addItems: (items) => set((s) => ({ items: [...s.items, ...items] })),
      removeItem: (id) => set((s) => ({ items: s.items.filter((i) => i.id !== id) })),
      setDesign: (patch) => set((s) => ({ design: { ...s.design, ...patch } })),
      setSheet: (patch) => set((s) => ({ sheet: { ...s.sheet, ...patch } })),
      chooseTemplate: (id) =>
        set((s) => {
          const own = s.saved.find((t) => t.id === id);
          if (own) return { design: own.design, sheet: own.sheet, templateId: id };
          const t = TEMPLATES.find((x) => x.id === id);
          if (!t) return {};
          return { ...applyTemplate(t, s.design, TEMPLATES.find((x) => x.id === s.templateId)), templateId: id };
        }),
      saveTemplate: (name) =>
        set((s) => {
          const t = { id: newId(), name, design: s.design, sheet: s.sheet };
          return { saved: [...s.saved, t], templateId: t.id };
        }),
      deleteTemplate: (id) =>
        set((s) => ({ saved: s.saved.filter((t) => t.id !== id), templateId: s.templateId === id ? null : s.templateId })),
      setSingle: (patch) => set((s) => ({ single: { ...s.single, ...patch } })),
      addScan: (r) => set((s) => ({ scans: [{ ...r, id: newId(), at: Date.now() }, ...s.scans].slice(0, 2000) })),
      clearScans: () => set({ scans: [] }),
      loadJob: (job) => set({ ...job, templateId: null }),
    }),
    {
      name: STORE_KEY,
      storage,
      partialize: ({ items, design, sheet, templateId, saved, single, scans }) => ({ items, design, sheet, templateId, saved, single, scans }),
      version: 1,
      skipHydration: true,
      // เวอร์ชันใหม่อาจมีค่าตั้งเพิ่ม เติมค่าตั้งต้นให้ข้อมูลเก่าเสมอ
      merge: (saved, current) => {
        const s = (saved ?? {}) as Partial<State>;
        return {
          ...current,
          ...s,
          design: { ...DEFAULT_DESIGN, ...s.design },
          sheet: { ...DEFAULT_SHEET, ...s.sheet },
          single: { ...DEFAULT_SINGLE, ...s.single },
        };
      },
    },
  ),
);
