"use client";

import { ChevronLeft, ChevronRight, FileDown, Printer, ScanLine, Trash2 } from "lucide-react";
import Link from "next/link";
import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { SceneView } from "@/components/scene-view";
import { SymbologyPicker } from "@/components/symbology-picker";
import { Button, buttonClass, cx, Field, IconButton, More, Notice, NumberInput, Panel, Segmented, Select, Switch, TextInput, toast } from "@/components/ui";
import { encode } from "@/lib/barcode";
import { compareForLabel } from "@/lib/compare";
import { FONTS, type FontId } from "@/lib/fonts";
import { layoutLabel, type Item, type LabelDesign } from "@/lib/label";
import { scenesToPdf } from "@/lib/pdf";
import { currentDevice } from "@/lib/platform";
import { downloadBlob, safeName, scanScene } from "@/lib/scanner";
import { checkItem, computeGrid, pageScene, paginate, type Grid, type ItemIssue, type Page, type SheetSettings } from "@/lib/sheet";
import { useStore } from "@/lib/store";
import { getSymbology, matchesScan } from "@/lib/symbologies";
import { PAPERS, TEMPLATES } from "@/lib/templates";

const thaiDate = () => new Date().toLocaleDateString("th-TH", { day: "2-digit", month: "2-digit", year: "numeric" });

export function PrintPage() {
  const all = useStore((s) => s.items);
  const items = useMemo(() => all.filter((i) => i.qty > 0 && (i.code.trim() || i.name.trim())), [all]);

  if (!items.length) {
    return (
      <Panel className="py-16 text-center">
        <h1 className="text-xl font-semibold">ยังไม่มีรายการให้จัดหน้า</h1>
        <p className="text-mute mt-1">ใส่รหัสและชื่อยาก่อน แล้วกลับมาเลือกขนาดป้าย</p>
        <Link href="/batch" className={buttonClass("primary", "mt-5")}>ไปใส่รายการ</Link>
      </Panel>
    );
  }
  return <Workspace items={items} />;
}

function Workspace({ items: liveItems }: { items: Item[] }) {
  const liveDesign = useStore((s) => s.design);
  const liveSheet = useStore((s) => s.sheet);
  const items = useDeferredValue(liveItems);
  const design = useDeferredValue(liveDesign);
  const sheet = useDeferredValue(liveSheet);
  const setDesign = useStore((s) => s.setDesign);

  const grid = useMemo(() => computeGrid(sheet), [sheet]);
  const pages = useMemo(() => paginate(items, sheet), [items, sheet]);
  const issues = useIssues(items, design, sheet, grid);
  const comparison = useMemo(
    () => (grid.error ? [] : compareForLabel(items, design, grid.labelW, grid.labelH, sheet.dpi)),
    [items, design, grid, sheet.dpi],
  );

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] lg:items-start">
      <h1 className="sr-only">จัดหน้าและออก PDF</h1>
      <div className="min-w-0 space-y-5">
        <TemplatePanel />
        <Panel title="เนื้อหาบนป้าย">
          <ContentSettings d={liveDesign} set={setDesign} />
        </Panel>
        <Panel title="ชนิดโค้ด">
          {grid.error ? <p className="text-mute">แก้ขนาดกระดาษก่อนจึงเลือกได้</p> : (
            <SymbologyPicker value={liveDesign.symbology} list={comparison} onChange={(symbology) => setDesign({ symbology })} />
          )}
        </Panel>
        <Panel title="ปรับละเอียด">
          <Details />
        </Panel>
      </div>
      <div className="order-first min-w-0 lg:sticky lg:top-20 lg:order-none">
        <Output items={items} design={design} sheet={sheet} grid={grid} pages={pages} issues={issues} />
      </div>
    </div>
  );
}

/** ตรวจทุกรายการทีละช่วงสั้น ๆ เพื่อไม่ให้หน้าจอค้างกับงานหลายพันรายการ คืน null ระหว่างตรวจ */
function useIssues(items: Item[], design: LabelDesign, sheet: SheetSettings, grid: Grid): ItemIssue[] | null {
  const key = useMemo(() => ({ items, design, sheet, grid }), [items, design, sheet, grid]);
  const [state, setState] = useState<{ key: object; list: ItemIssue[] } | null>(null);
  useEffect(() => {
    let live = true;
    (async () => {
      const list: ItemIssue[] = [];
      let start = performance.now();
      for (const item of key.grid.error ? [] : key.items) {
        const issue = checkItem(item, key.design, key.sheet, key.grid);
        if (issue) list.push(issue);
        if (performance.now() - start > 12) {
          await new Promise((r) => setTimeout(r));
          if (!live) return;
          start = performance.now();
        }
      }
      if (live) setState({ key, list });
    })();
    return () => { live = false; };
  }, [key]);
  return state?.key === key ? state.list : null;
}

function TemplatePanel() {
  const current = useStore((s) => s.templateId);
  const saved = useStore((s) => s.saved);
  const { chooseTemplate, saveTemplate, deleteTemplate } = useStore.getState();
  const [group, setGroup] = useState<"a4" | "roll" | "own">(() => (saved.some((t) => t.id === current) ? "own" : (TEMPLATES.find((t) => t.id === current)?.group ?? "a4")));
  const [name, setName] = useState("");
  const card = (id: string, title: string, note: string) => (
    <button key={id} type="button" aria-pressed={current === id} onClick={() => chooseTemplate(id)}
      className={cx("w-full rounded-md border px-3 py-2.5 text-left", current === id ? "border-brand bg-brand-soft ring-brand ring-1" : "border-line hover:border-field")}>
      <span className="block font-medium">{title}</span>
      <span className="text-mute block text-sm">{note}</span>
    </button>
  );
  return (
    <Panel title="ขนาดป้าย">
      <Segmented hideLabel label="กลุ่มเทมเพลต" value={group} onChange={setGroup}
        options={[{ id: "a4", label: "กระดาษ A4" }, { id: "roll", label: "สติกเกอร์ม้วน" }, { id: "own", label: "ของฉัน" }]} />
      <div className="mt-3 grid gap-2">
        {group !== "own" && TEMPLATES.filter((t) => t.group === group).map((t) => card(t.id, t.name, t.note))}
        {group === "own" && (
          <>
            {saved.length === 0 && <p className="text-mute">ปรับป้ายให้ถูกใจ แล้วตั้งชื่อเก็บไว้ใช้ครั้งต่อไป</p>}
            {saved.map((t) => (
              <div key={t.id} className="flex items-center gap-1">
                {card(t.id, t.name, `${t.sheet.paperW}×${t.sheet.paperH} มม. · ${getSymbology(t.design.symbology).label}`)}
                <IconButton label={`ลบเทมเพลต ${t.name}`} className="hover:text-bad" onClick={() => deleteTemplate(t.id)}><Trash2 className="size-5" /></IconButton>
              </div>
            ))}
            <form className="flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); if (!name.trim()) return; saveTemplate(name.trim()); setName(""); toast("บันทึกเทมเพลตแล้ว"); }}>
              <Field label="บันทึกแบบปัจจุบันเป็น" className="flex-1"><TextInput value={name} onChange={(e) => setName(e.target.value)} placeholder="เช่น ป้ายห้องผ่าตัด" /></Field>
              <Button type="submit" variant="primary" disabled={!name.trim()}>บันทึก</Button>
            </form>
          </>
        )}
      </div>
    </Panel>
  );
}

function ContentSettings({ d, set }: { d: LabelDesign; set: (p: Partial<LabelDesign>) => void }) {
  return (
    <div className="space-y-3">
      <Field label="หัวป้าย">
        <TextInput value={d.brand} onChange={(e) => set({ brand: e.target.value })} placeholder="เช่น ชื่อโรงพยาบาล หรือ OR-Careventory" />
      </Field>
      <div className="divide-line divide-y">
        <Switch label="ชื่อยา" checked={d.showName} onChange={(showName) => set({ showName })} />
        <Switch label="ความแรง / วิธีใช้" checked={d.showDetail} onChange={(showDetail) => set({ showDetail })} />
        <Switch label="Lot และวันหมดอายุ" checked={d.showLotExp} onChange={(showLotExp) => set({ showLotExp })} />
        <Switch label="บรรทัดรหัส (Code: …)" checked={d.showCodeLine} onChange={(showCodeLine) => set({ showCodeLine })} />
        <Switch label="รหัสใต้โค้ด" checked={d.showHuman} onChange={(showHuman) => set({ showHuman })} />
        <Switch label="ลำดับดวง (1/10)" checked={d.showCounter} onChange={(showCounter) => set({ showCounter })} />
      </div>
    </div>
  );
}

function Details() {
  const d = useStore((s) => s.design);
  const s = useStore((x) => x.sheet);
  const set = useStore((x) => x.setDesign);
  const setS = useStore((x) => x.setSheet);
  const num = (label: string, key: NumKey<LabelDesign>, min: number, max: number, step: number, suffix: string, hint?: string) => (
    <Field label={label} hint={hint}><NumberInput value={d[key]} min={min} max={max} step={step} suffix={suffix} onChange={(v) => set({ [key]: v })} /></Field>
  );
  const numS = (label: string, key: NumKey<SheetSettings>, min: number, max: number, step: number, suffix?: string) => (
    <Field label={label}><NumberInput value={s[key]} min={min} max={max} step={step} suffix={suffix} onChange={(v) => setS({ [key]: v })} /></Field>
  );
  const is2d = getSymbology(d.symbology).kind === "2d";
  const paper = PAPERS.find((p) => p.w === s.paperW && p.h === s.paperH)?.id ?? "custom";
  return (
    <div className="-mt-2 [&>details:first-child]:border-t-0">
      <More title="ขนาดและตำแหน่งโค้ด">
        <Segmented label="ตำแหน่งโค้ด" value={d.layout} onChange={(layout: LabelDesign["layout"]) => set({ layout })}
          options={[{ id: "stack", label: "ด้านล่าง" }, { id: "side", label: "ด้านซ้าย" }]} />
        <div className="grid grid-cols-2 gap-3">
          {is2d ? num("ขนาดโค้ด", "codeSize", 5, 100, 1, "มม.") : (
            <>
              {num("ความสูงแท่ง", "barHeight", 4, 100, 1, "มม.")}
              {num("ความกว้างเส้นสูงสุด", "maxModule", 0.1, 1.5, 0.01, "มม.")}
              {num("ชดเชยหมึกซึม", "inkSpread", 0, 0.15, 0.01, "มม.")}
            </>
          )}
          {d.symbology === "qrcode" && (
            <Field label="ความทนรอยเปื้อน">
              <Select value={d.ecc} onChange={(e) => set({ ecc: e.target.value as LabelDesign["ecc"] })}>
                <option value="L">ต่ำ</option><option value="M">ปกติ</option><option value="Q">สูง</option><option value="H">สูงสุด</option>
              </Select>
            </Field>
          )}
        </div>
        {!is2d && <p className="text-mute text-sm">พิมพ์แล้วเส้นติดกัน ลองตั้งชดเชยหมึกซึม 0.03 ถึง 0.06 มม.</p>}
      </More>
      <More title="ตัวอักษรและกรอบ">
        <div className="grid grid-cols-2 gap-3">
          <Field label="ฟอนต์">
            <Select value={d.font} onChange={(e) => set({ font: e.target.value as FontId })}>{FONTS.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}</Select>
          </Field>
          <Field label="กรอบ">
            <Select value={d.border} onChange={(e) => set({ border: e.target.value as LabelDesign["border"] })}>
              <option value="none">ไม่มี</option><option value="dashed">เส้นประ (ไว้ตัด)</option><option value="solid">เส้นทึบ</option>
            </Select>
          </Field>
          {num("หัวป้าย", "brandPt", 5, 40, 0.5, "pt")}
          {num("ชื่อยา", "namePt", 5, 60, 0.5, "pt")}
          {num("ข้อความอื่น", "textPt", 5, 40, 0.5, "pt")}
          {num("รหัสใต้โค้ด", "humanPt", 5, 40, 0.5, "pt")}
          {num("ระยะขอบในป้าย", "padding", 0.5, 20, 0.5, "มม.")}
          <Field label="คำนำหน้ารหัส"><TextInput value={d.codePrefix} onChange={(e) => set({ codePrefix: e.target.value })} /></Field>
        </div>
        <Segmented label="จัดข้อความ" value={d.align} onChange={(align: LabelDesign["align"]) => set({ align })} options={[{ id: "left", label: "ชิดซ้าย" }, { id: "center", label: "กึ่งกลาง" }]} />
      </More>
      <More title="กระดาษและการแบ่งป้าย">
        <div className="grid grid-cols-2 gap-3">
          <Field label="กระดาษ" className="col-span-2">
            <Select value={paper} onChange={(e) => { const p = PAPERS.find((x) => x.id === e.target.value); if (p) setS({ paperW: p.w, paperH: p.h }); }}>
              {PAPERS.map((p) => <option key={p.id} value={p.id}>{p.label} ({p.w}×{p.h} มม.)</option>)}
              <option value="custom" disabled={paper !== "custom"}>กำหนดเอง</option>
            </Select>
          </Field>
          {numS("กระดาษกว้าง", "paperW", 10, 1000, 0.1, "มม.")}
          {numS("กระดาษสูง", "paperH", 10, 1000, 0.1, "มม.")}
        </div>
        <Button className="w-full" onClick={() => setS({ paperW: s.paperH, paperH: s.paperW })}>สลับแนวตั้ง / แนวนอน</Button>
        <div className="grid grid-cols-2 gap-3">
          {numS("คอลัมน์", "cols", 1, 30, 1)}
          {numS("แถว", "rows", 1, 60, 1)}
        </div>
        <Segmented label="ขนาดป้าย" value={s.sizeMode} onChange={(sizeMode: SheetSettings["sizeMode"]) => setS({ sizeMode })} options={[{ id: "fit", label: "แบ่งเต็มกระดาษ" }, { id: "fixed", label: "กำหนดเอง" }]} />
        <div className="grid grid-cols-2 gap-3">
          {s.sizeMode === "fixed" && numS("ป้ายกว้าง", "labelW", 8, 500, 0.1, "มม.")}
          {s.sizeMode === "fixed" && numS("ป้ายสูง", "labelH", 6, 500, 0.1, "มม.")}
          {numS("ขอบบน", "marginTop", 0, 100, 0.1, "มม.")}
          {numS("ขอบล่าง", "marginBottom", 0, 100, 0.1, "มม.")}
          {numS("ขอบซ้าย", "marginLeft", 0, 100, 0.1, "มม.")}
          {numS("ขอบขวา", "marginRight", 0, 100, 0.1, "มม.")}
          {numS("ช่องไฟแนวนอน", "gapX", 0, 50, 0.1, "มม.")}
          {numS("ช่องไฟแนวตั้ง", "gapY", 0, 50, 0.1, "มม.")}
        </div>
      </More>
      <More title="การเรียงและหัวกระดาษ">
        <Switch label="ขึ้นหน้าใหม่ทุกรายการ" checked={s.groupByItem} onChange={(groupByItem) => setS({ groupByItem })} />
        <div className="grid grid-cols-2 gap-3">
          {numS("เว้นดวงที่ใช้แล้ว", "skip", 0, Math.max(0, s.cols * s.rows - 1), 1, "ดวง")}
          <Field label="เครื่องพิมพ์">
            <Select value={s.dpi} onChange={(e) => setS({ dpi: Number(e.target.value) })}>
              <option value={0}>เลเซอร์ / อิงก์เจ็ต</option><option value={203}>ความร้อน 203 dpi</option><option value={300}>ความร้อน 300 dpi</option><option value={600}>ความร้อน 600 dpi</option>
            </Select>
          </Field>
        </div>
        <Switch label="หัวกระดาษ" checked={s.showHeader} onChange={(showHeader) => setS({ showHeader })} />
        {s.showHeader && (
          <>
            <Field label="ด้านซ้าย"><TextInput value={s.headerLeft} onChange={(e) => setS({ headerLeft: e.target.value })} /></Field>
            <Field label="ด้านขวา" hint="ใช้ {name} {code} {item} {items} {qty} {page} {pages} {date} ได้"><TextInput value={s.headerRight} onChange={(e) => setS({ headerRight: e.target.value })} /></Field>
          </>
        )}
      </More>
    </div>
  );
}

type NumKey<T> = { [K in keyof T]: T[K] extends number ? K : never }[keyof T];

interface OutputProps {
  items: Item[];
  design: LabelDesign;
  sheet: SheetSettings;
  grid: Grid;
  pages: Page[];
  issues: ItemIssue[] | null;
}

function Output({ items, design, sheet, grid, pages, issues }: OutputProps) {
  const [index, setIndex] = useState(0);
  const [progress, setProgress] = useState<string | null>(null);
  const abort = useRef<AbortController | null>(null);
  useEffect(() => () => abort.current?.abort(), []);

  const at = Math.min(index, Math.max(0, pages.length - 1));
  const ctx = useMemo(() => ({ pages: pages.length, items: items.length, date: thaiDate() }), [pages.length, items.length]);
  const scene = useMemo(
    () => (grid.error || !pages[at] ? null : pageScene(pages[at], { ...ctx, index: at }, design, sheet, grid)),
    [grid, pages, at, ctx, design, sheet],
  );
  const total = items.reduce((n, i) => n + i.qty, 0);
  const errors = (issues ?? []).filter((i) => i.warnings.some((w) => w.level === "error"));
  const blocked = !!grid.error || !issues || errors.length > 0;

  async function make(): Promise<Uint8Array> {
    const ctl = new AbortController();
    abort.current = ctl;
    setProgress("กำลังสร้าง PDF…");
    try {
      return await scenesToPdf(pages.length, (i) => pageScene(pages[i], { ...ctx, index: i }, design, sheet, grid), {
        title: design.brand ? `ป้ายยา ${design.brand}` : "ป้ายยา",
        signal: ctl.signal,
        onProgress: (n, all) => n % 4 === 0 && setProgress(`สร้างแล้ว ${n}/${all} หน้า`),
      });
    } finally {
      setProgress(null);
    }
  }

  function report(e: unknown) {
    const err = e as Error;
    if (err.name !== "AbortError") toast(`สร้าง PDF ไม่สำเร็จ: ${err.message}`, true);
  }
  async function savePdf() {
    const bytes = await make();
    const base = items.length === 1 ? items[0].name || items[0].code : `ป้ายยา ${items.length} รายการ ${total} ดวง`;
    downloadBlob(bytes as BlobPart, "application/pdf", `${safeName(base)}.pdf`);
  }
  async function printPdf() {
    const bytes = (await make()) as BlobPart;
    if (currentDevice().os === "ios") {
      // iOS สั่งพิมพ์ PDF จากหน้าเว็บตรง ๆ ไม่ได้ ใช้เมนูพิมพ์ในแผ่นแชร์
      await downloadBlob(bytes, "application/pdf", "ป้ายยา.pdf", true);
      return;
    }
    const url = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
    const frame = document.createElement("iframe");
    frame.style.cssText = "position:fixed;width:1px;height:1px;opacity:0;border:0;left:-10px;top:0";
    frame.onload = () => {
      frame.contentWindow?.focus();
      frame.contentWindow?.print();
    };
    frame.src = url;
    document.body.append(frame);
    // เผื่อเวลาให้ผู้ใช้อยู่ในหน้าต่างสั่งพิมพ์
    setTimeout(() => { frame.remove(); URL.revokeObjectURL(url); }, 10 * 60_000);
  }
  const save = () => void savePdf().catch(report);
  const print = () => void printPdf().catch(report);

  return (
    <Panel>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="tabular-nums">
          <strong className="font-semibold">{items.length.toLocaleString()}</strong> รายการ,{" "}
          <strong className="font-semibold">{total.toLocaleString()}</strong> ดวง,{" "}
          <strong className="font-semibold">{pages.length.toLocaleString()}</strong> หน้า
          {!grid.error && <span className="text-mute"> (ป้าย {grid.labelW.toFixed(1)}×{grid.labelH.toFixed(1)} มม.)</span>}
        </p>
        <div className="flex flex-wrap gap-2">
          <Button disabled={blocked || !!progress} onClick={print}><Printer className="size-5" /> พิมพ์</Button>
          <Button variant="primary" disabled={blocked || !!progress} onClick={save}><FileDown className="size-5" /> {progress ?? "ดาวน์โหลด PDF"}</Button>
          {progress && <Button variant="danger" onClick={() => abort.current?.abort()}>ยกเลิก</Button>}
        </div>
      </div>

      <div className="mt-3 space-y-2">
        {grid.error && <Notice tone="bad">{grid.error}</Notice>}
        {!issues && <p role="status" className="text-mute px-3 py-2">กำลังตรวจ {items.length.toLocaleString()} รายการ…</p>}
        <Issues issues={issues ?? []} errors={errors.length} total={items.length} onForce={grid.error || progress ? undefined : save} />
        {!grid.error && <ScanAll items={items} design={design} sheet={sheet} grid={grid} />}
      </div>

      {scene && (
        <>
          <div className="border-line mt-4 grid place-items-center rounded-md border bg-desk p-3 md:p-5">
            <SceneView scene={scene} label={`ตัวอย่างหน้า ${at + 1}`} className="shadow-md" style={{ width: `min(100%, calc(72dvh * ${scene.w / scene.h}), ${scene.w * 8}px)` }} />
          </div>
          <div className="mt-3 flex items-center justify-center gap-2">
            <IconButton label="หน้าก่อน" disabled={at === 0} onClick={() => setIndex(at - 1)}><ChevronLeft className="size-5" /></IconButton>
            <span className="tabular-nums">หน้า {at + 1} / {pages.length}</span>
            <IconButton label="หน้าถัดไป" disabled={at >= pages.length - 1} onClick={() => setIndex(at + 1)}><ChevronRight className="size-5" /></IconButton>
          </div>
        </>
      )}
      <p className="text-mute mt-3 text-center text-sm">ตอนสั่งพิมพ์ เลือกขนาด 100% (Actual size) เพื่อให้ตรงกับสติกเกอร์และสแกนติดง่าย</p>
    </Panel>
  );
}

function Issues({ issues, errors, total, onForce }: { issues: ItemIssue[]; errors: number; total: number; onForce?: () => void }) {
  if (!issues.length) return null;
  return (
    <Notice tone={errors ? "bad" : "warn"}>
      <p className="font-medium">{errors ? `ต้องแก้ ${errors} จาก ${total} รายการก่อนพิมพ์` : `ควรตรวจ ${issues.length} รายการ`}</p>
      <ul className="mt-1 max-h-40 space-y-1 overflow-auto">
        {issues.slice(0, 30).map((i) => (
          <li key={i.itemId}><span className="font-medium">{i.name || i.code}</span>: {i.warnings.map((w) => w.text).join(" / ")}</li>
        ))}
        {issues.length > 30 && <li>และอีก {issues.length - 30} รายการ</li>}
      </ul>
      {errors > 0 && onForce && (
        <button type="button" className="mt-2 min-h-8 underline underline-offset-2" onClick={onForce}>ดาวน์โหลด PDF ทั้งที่ยังไม่แก้</button>
      )}
    </Notice>
  );
}

/** เรนเดอร์ป้ายจริงของทุกรหัสที่ความละเอียดเครื่องพิมพ์ แล้วอ่านกลับเทียบกับข้อมูล */
function ScanAll({ items, design, sheet, grid }: Pick<OutputProps, "items" | "design" | "sheet" | "grid">) {
  const key = useMemo(() => ({ items, design, sheet }), [items, design, sheet]);
  const [state, setState] = useState<{ key: object; done: number; all: number; bad: string[] } | null>(null);
  const token = useRef(0);
  useEffect(() => () => { token.current++; }, [key]);

  async function start() {
    const mine = ++token.current;
    const unique = [...new Map(items.map((i) => [i.code.trim(), i])).values()];
    const bad: string[] = [];
    setState({ key, done: 0, all: unique.length, bad });
    for (const [n, item] of unique.entries()) {
      const enc = encode(design.symbology, item.code, design.ecc);
      let ok = false;
      if (enc.ok) {
        const label = layoutLabel(item, { n: 1, total: item.qty }, design, grid.labelW, grid.labelH, sheet.dpi);
        const scene = { w: grid.labelW, h: grid.labelH, ops: label.ops };
        ok = await scanScene(scene, (sheet.dpi || 300) / 25.4).then((r) => r.some((x) => matchesScan(design.symbology, enc.code.value, x.text)), () => false);
      }
      if (token.current !== mine) return;
      if (!ok) bad.push(item.code || item.name);
      setState({ key, done: n + 1, all: unique.length, bad: [...bad] });
    }
  }

  const s = state?.key === key ? state : null;
  if (!s) {
    return <Button className="w-full" onClick={start}><ScanLine className="size-5" /> ทดลองสแกนทุกรหัสก่อนพิมพ์</Button>;
  }
  if (s.done < s.all) return <p role="status" className="text-mute px-3 py-2 tabular-nums">กำลังทดลองสแกน {s.done}/{s.all}…</p>;
  return s.bad.length
    ? <Notice tone="bad">อ่านไม่ได้ {s.bad.length} จาก {s.all} รหัส: {s.bad.slice(0, 10).join(", ")}</Notice>
    : <Notice tone="good">อ่านได้ครบ {s.all} รหัส ข้อมูลตรงทุกรายการ</Notice>;
}
