"use client";

import { Copy, FileDown, ImageDown, ImagePlus, ListPlus, Trash2 } from "lucide-react";
import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { SceneView } from "@/components/scene-view";
import { SymbologyPicker } from "@/components/symbology-picker";
import { Button, buttonClass, Field, More, Notice, NumberInput, Panel, Segmented, Select, Switch, TextInput, toast, Warnings } from "@/components/ui";
import { compareForSingle } from "@/lib/compare";
import { FONTS, type FontId } from "@/lib/fonts";
import { scenesToPdf } from "@/lib/pdf";
import { sceneToSvg, type Scene } from "@/lib/scene";
import { downloadBlob, safeName, scanScene, sceneToCanvas } from "@/lib/scanner";
import { buildContent, buildSingle, type ContentKind, type QrStyle } from "@/lib/single";
import { blankItem, useStore } from "@/lib/store";
import { getSymbology, matchesScan, type SymbologyId } from "@/lib/symbologies";

const KINDS: { id: ContentKind; label: string }[] = [
  { id: "text", label: "ข้อความ" },
  { id: "url", label: "ลิงก์" },
  { id: "wifi", label: "Wi-Fi" },
  { id: "vcard", label: "นามบัตร" },
  { id: "tel", label: "โทร" },
  { id: "email", label: "อีเมล" },
];

export function SinglePage() {
  const single = useStore((s) => s.single);
  const set = useStore((s) => s.setSingle);
  const addItems = useStore((s) => s.addItems);
  const d = useDeferredValue(single);
  const result = useMemo(() => buildSingle(d), [d]);
  const content = buildContent(d);
  const comparison = useMemo(() => compareForSingle(d, content), [d, content]);
  const sym = getSymbology(single.symbology);
  const isQr = single.symbology === "qrcode";
  const { scene } = result;

  function pickSymbology(id: SymbologyId) {
    // ย้ายเนื้อหาไปช่องข้อความ เมื่อเปลี่ยนจาก QR สำเร็จรูปเป็นชนิดอื่น
    if (id !== "qrcode" && single.kind !== "text") {
      set({ symbology: id, kind: "text", fields: { ...single.fields, text: content || single.fields.text } });
    } else set({ symbology: id });
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(22rem,28rem)] lg:items-start">
      <h1 className="sr-only">สร้างบาร์โค้ดหรือ QR Code เดี่ยว</h1>

      <div className="min-w-0 space-y-5">
        <Panel title="ข้อมูล">
          <div className="space-y-4">
            {isQr && (
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="ประเภทเนื้อหา">
                {KINDS.map((k) => (
                  <button
                    key={k.id}
                    type="button"
                    aria-pressed={single.kind === k.id}
                    onClick={() => set({ kind: k.id })}
                    className={`min-h-10 rounded-md border px-3 ${single.kind === k.id ? "border-brand bg-brand-soft text-brand-deep font-semibold" : "border-line hover:border-field"}`}
                  >
                    {k.label}
                  </button>
                ))}
              </div>
            )}
            <ContentFields />
            <Field label="ข้อความด้านบน (ไม่บังคับ)">
              <TextInput value={single.caption} onChange={(e) => set({ caption: e.target.value })} placeholder="เช่น ชื่อยา หรือชื่อสินค้า" />
            </Field>
          </div>
        </Panel>

        <Panel title="ชนิดโค้ด">
          <SymbologyPicker value={single.symbology} list={comparison} onChange={pickSymbology} />
        </Panel>

        <Panel title="ปรับแต่ง">
          <div className="grid gap-4 sm:grid-cols-2">
            <ColorField label="สีโค้ด" value={single.ink} onChange={(ink) => set({ ink })} />
            <ColorField label="สีพื้น" value={single.paper} onChange={(paper) => set({ paper })} />
            <Field label="กว้างไม่เกิน" hint="ข้อความยาวจะถูกบีบให้อยู่ในความกว้างนี้">
              <NumberInput value={single.maxWidth} min={10} max={300} onChange={(maxWidth) => set({ maxWidth })} suffix="มม." />
            </Field>
            {sym.kind === "2d" && (
              <Field label="ขนาดโค้ด" hint="ยิ่งใหญ่ ยิ่งสแกนง่าย">
                <NumberInput value={single.codeSize} min={5} max={200} onChange={(codeSize) => set({ codeSize })} suffix="มม." />
              </Field>
            )}
            {sym.kind === "1d" && (
              <Field label="ความสูงแท่ง">
                <NumberInput value={single.barHeight} min={4} max={100} onChange={(barHeight) => set({ barHeight })} suffix="มม." />
              </Field>
            )}
          </div>
          <div className="my-3">
            <Switch label="แสดงข้อความใต้โค้ด" checked={single.showHuman} onChange={(showHuman) => set({ showHuman })} />
          </div>
          {isQr && (
            <More title="รูปแบบ QR และโลโก้" open>
              <Segmented
                label="รูปทรงจุด"
                value={single.qrStyle}
                onChange={(qrStyle: QrStyle) => set({ qrStyle })}
                options={[
                  { id: "square", label: "เหลี่ยม" },
                  { id: "rounded", label: "มุมมน" },
                  { id: "dots", label: "จุดกลม" },
                ]}
              />
              <LogoField />
            </More>
          )}
          <More title="ตั้งค่าละเอียด">
            <div className="grid gap-4 sm:grid-cols-2">
              {sym.kind === "1d" && (
                <Field label="ความกว้างเส้นเล็กสุด" hint="ยิ่งกว้าง ยิ่งสแกนง่าย">
                  <NumberInput value={single.moduleMm} min={0.1} max={3} step={0.01} onChange={(moduleMm) => set({ moduleMm })} suffix="มม." />
                </Field>
              )}
              {sym.kind === "1d" && (
                <Field label="ชดเชยหมึกซึม" hint="ลดความหนาเส้นดำ ลอง 0.03 ถึง 0.06 ถ้าพิมพ์แล้วเส้นติดกัน">
                  <NumberInput value={single.inkSpread} min={0} max={0.15} step={0.01} onChange={(inkSpread) => set({ inkSpread })} suffix="มม." />
                </Field>
              )}
              {isQr && (
                <Field label="ความทนรอยเปื้อน" hint={single.logo ? "มีโลโก้ ระบบใช้ระดับสูงสุดให้แล้ว" : undefined}>
                  <Select value={single.logo ? "H" : single.ecc} disabled={!!single.logo} onChange={(e) => set({ ecc: e.target.value as "L" | "M" | "Q" | "H" })}>
                    <option value="L">ต่ำ (7%)</option>
                    <option value="M">ปกติ (15%)</option>
                    <option value="Q">สูง (25%)</option>
                    <option value="H">สูงสุด (30%)</option>
                  </Select>
                </Field>
              )}
              <Field label="ฟอนต์">
                <Select value={single.font} onChange={(e) => set({ font: e.target.value as FontId })}>
                  {FONTS.map((f) => (
                    <option key={f.id} value={f.id}>{f.label}</option>
                  ))}
                </Select>
              </Field>
              <Field label="ขนาดตัวอักษร">
                <NumberInput value={single.textPt} min={5} max={48} onChange={(textPt) => set({ textPt })} suffix="pt" />
              </Field>
            </div>
          </More>
        </Panel>
      </div>

      <div className="order-first lg:sticky lg:top-20 lg:order-none">
        <Panel>
          <div className="border-line grid min-h-40 place-items-center rounded-md border bg-[#e9edec] p-4 md:min-h-56">
            {scene ? (
              <SceneView scene={scene} label={`ตัวอย่าง ${sym.label}`} style={{ width: `min(100%, ${Math.max(150, scene.w * 4.5)}px)` }} />
            ) : (
              <p className="text-mute text-center">ตัวอย่างจะแสดงเมื่อข้อมูลถูกต้อง</p>
            )}
          </div>
          {scene && (
            <p className="text-mute mt-2 text-center text-sm tabular-nums">
              ขนาดพิมพ์จริง {scene.w.toFixed(1)} × {scene.h.toFixed(1)} มม.
            </p>
          )}
          <div className="mt-3 space-y-2">
            <Warnings list={result.warnings} />
            {scene && <LiveCheck scene={scene} expected={result.value} id={d.symbology} />}
          </div>
          <Downloads scene={scene} moduleMm={result.moduleMm} name={safeName(single.caption || result.value)} />
          <Button
            variant="ghost"
            className="mt-2 w-full"
            disabled={!scene}
            onClick={() => {
              addItems([blankItem({ code: content, name: single.caption })]);
              toast("เพิ่มเข้าหน้าสร้างหลายชุดแล้ว");
            }}
          >
            <ListPlus className="size-5" /> เพิ่มเข้าชุดป้าย
          </Button>
        </Panel>
      </div>
    </div>
  );
}

function ContentFields() {
  const { fields, kind, symbology } = useStore((s) => s.single);
  const set = useStore((s) => s.setSingle);
  const bind = (k: string) => ({
    value: fields[k] ?? "",
    onChange: (e: { target: { value: string } }) => set({ fields: { ...fields, [k]: e.target.value } }),
  });
  if (symbology !== "qrcode") {
    const s = getSymbology(symbology);
    return (
      <Field
        label="รหัสหรือข้อความ"
        hint={
          <>
            ตัวอย่าง {s.label}:{" "}
            <button type="button" className="text-brand break-all underline underline-offset-2" onClick={() => set({ fields: { ...fields, text: s.sample } })}>
              {s.sample}
            </button>
          </>
        }
      >
        <TextInput {...bind("text")} autoComplete="off" spellCheck={false} />
      </Field>
    );
  }
  switch (kind) {
    case "text":
      return (
        <Field label="ข้อความ">
          <textarea {...bind("text")} rows={3} className="border-field bg-panel w-full rounded-md border px-3 py-2 text-base" />
        </Field>
      );
    case "url":
      return <Field label="ลิงก์"><TextInput {...bind("url")} inputMode="url" placeholder="example.com" autoComplete="off" /></Field>;
    case "tel":
      return <Field label="เบอร์โทร"><TextInput {...bind("tel")} type="tel" autoComplete="off" /></Field>;
    case "email":
      return (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="อีเมล"><TextInput {...bind("email")} type="email" autoComplete="off" /></Field>
          <Field label="หัวข้อ (ไม่บังคับ)"><TextInput {...bind("subject")} /></Field>
        </div>
      );
    case "wifi":
      return (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="ชื่อ Wi-Fi"><TextInput {...bind("ssid")} autoComplete="off" /></Field>
          <Field label="ความปลอดภัย">
            <Select value={fields.wifiType || "WPA"} onChange={bind("wifiType").onChange}>
              <option value="WPA">WPA / WPA2 / WPA3</option>
              <option value="WEP">WEP</option>
              <option value="nopass">ไม่มีรหัสผ่าน</option>
            </Select>
          </Field>
          {fields.wifiType !== "nopass" && (
            <Field label="รหัสผ่าน Wi-Fi"><TextInput {...bind("wifiPass")} autoComplete="off" spellCheck={false} /></Field>
          )}
        </div>
      );
    case "vcard":
      return (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="ชื่อ"><TextInput {...bind("vName")} autoComplete="off" /></Field>
          <Field label="ตำแหน่ง"><TextInput {...bind("vTitle")} autoComplete="off" /></Field>
          <Field label="หน่วยงาน"><TextInput {...bind("vOrg")} autoComplete="off" /></Field>
          <Field label="โทร"><TextInput {...bind("vTel")} type="tel" autoComplete="off" /></Field>
          <Field label="อีเมล"><TextInput {...bind("vEmail")} type="email" autoComplete="off" /></Field>
        </div>
      );
  }
}

function ColorField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <Field label={label}>
      <span className="border-field flex min-h-10 items-center gap-3 rounded-md border px-2">
        <input type="color" value={value} onChange={(e) => onChange(e.target.value)} className="h-7 w-10 cursor-pointer" />
        <span className="uppercase tabular-nums">{value}</span>
      </span>
    </Field>
  );
}

function LogoField() {
  const logo = useStore((s) => s.single.logo);
  const set = useStore((s) => s.setSingle);
  async function load(file: File | undefined) {
    if (!file) return;
    try {
      const bmp = await createImageBitmap(file);
      const size = 320;
      const c = document.createElement("canvas");
      c.width = c.height = size;
      const k = Math.min(size / bmp.width, size / bmp.height);
      c.getContext("2d")!.drawImage(bmp, (size - bmp.width * k) / 2, (size - bmp.height * k) / 2, bmp.width * k, bmp.height * k);
      set({ logo: c.toDataURL("image/png") });
    } catch {
      toast("เปิดไฟล์ภาพนี้ไม่ได้ ให้ใช้ PNG หรือ JPG", true);
    }
  }
  return (
    <div className="flex flex-wrap items-center gap-3">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {logo && <img src={logo} alt="โลโก้ที่เลือก" className="border-line size-12 rounded border object-contain" />}
      <label className={buttonClass("outline", "relative has-focus-visible:outline-2")}>
        <ImagePlus className="size-5" /> {logo ? "เปลี่ยนโลโก้" : "ใส่โลโก้กลาง QR"}
        <input
          type="file"
          accept="image/*"
          className="sr-only"
          onChange={(e) => {
            load(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </label>
      {logo && (
        <Button variant="danger" onClick={() => set({ logo: null })}>
          <Trash2 className="size-5" /> เอาออก
        </Button>
      )}
    </div>
  );
}

/** อ่านโค้ดที่สร้างกลับจริง ๆ ที่ความละเอียดงานพิมพ์ 300 dpi */
function LiveCheck({ scene, expected, id }: { scene: Scene; expected: string; id: SymbologyId }) {
  const [state, setState] = useState<{ scene: Scene; ok: boolean } | null>(null);
  useEffect(() => {
    let live = true;
    const t = setTimeout(async () => {
      const ok = await scanScene(scene, 300 / 25.4).then(
        (r) => r.some((x) => matchesScan(id, expected, x.text)),
        () => false,
      );
      if (live) setState({ scene, ok });
    }, 350);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [scene, expected, id]);
  if (state?.scene !== scene) return <p className="text-mute px-3 py-2.5 text-[0.95rem]">กำลังทดลองสแกน…</p>;
  return state.ok ? (
    <Notice tone="good">ทดลองอ่านกลับแล้ว ข้อมูลตรงกัน</Notice>
  ) : (
    <Notice tone="bad">ทดลองอ่านกลับไม่สำเร็จ ให้เพิ่มขนาด หรือเปลี่ยนสีและรูปทรง</Notice>
  );
}

function Downloads({ scene, moduleMm, name }: { scene: Scene | null; moduleMm: number; name: string }) {
  // ให้ 1 เส้นเท่ากับจำนวนพิกเซลเต็ม ภาพจะคมไม่มีขอบเบลอ
  const png = async () => {
    const perModule = Math.max(2, Math.round((moduleMm * 600) / 25.4));
    const canvas = await sceneToCanvas(scene!, perModule / moduleMm);
    return new Promise<Blob>((ok, fail) =>
      canvas.toBlob((b) => (b ? ok(b) : fail(new Error("สร้าง PNG ไม่สำเร็จ"))), "image/png"),
    );
  };
  const run = (fn: () => Promise<unknown>) => () => {
    fn().catch((e: Error) => toast(`ทำรายการไม่สำเร็จ: ${e.message}`, true));
  };
  return (
    <div className="mt-4 grid grid-cols-3 gap-2">
      <Button variant="primary" className="col-span-3" disabled={!scene} onClick={run(async () => downloadBlob(await png(), "image/png", `${name}.png`))}>
        <ImageDown className="size-5" /> ดาวน์โหลด PNG
      </Button>
      <Button disabled={!scene} onClick={run(async () => downloadBlob(sceneToSvg(scene!), "image/svg+xml", `${name}.svg`))}>
        <FileDown className="size-5" /> SVG
      </Button>
      <Button
        disabled={!scene}
        onClick={run(async () => downloadBlob((await scenesToPdf(1, () => scene!, { title: name })) as BlobPart, "application/pdf", `${name}.pdf`))}
      >
        <FileDown className="size-5" /> PDF
      </Button>
      <Button
        disabled={!scene}
        onClick={run(async () => {
          await navigator.clipboard.write([new ClipboardItem({ "image/png": png() })]);
          toast("คัดลอกภาพแล้ว");
        })}
      >
        <Copy className="size-5" /> คัดลอก
      </Button>
    </div>
  );
}
