"use client";

import { useMemo, useState } from "react";
import { encode } from "@/lib/barcode";
import { recommend, type Comparison } from "@/lib/compare";
import { codeOp } from "@/lib/label";
import { opsToSvg } from "@/lib/scene";
import { getSymbology, type SymbologyId } from "@/lib/symbologies";
import { Button, cx, Notice, Segmented } from "./ui";

const LEVEL = {
  good: { text: "สแกนง่าย", cls: "text-good" },
  fair: { text: "พอใช้ ควรลองพิมพ์", cls: "text-warn" },
  poor: { text: "เส้นจะติดกัน", cls: "text-bad" },
  unusable: { text: "ใช้กับข้อมูลนี้ไม่ได้", cls: "text-mute" },
};

function Thumb({ id }: { id: SymbologyId }) {
  const svg = useMemo(() => {
    const e = encode(id, getSymbology(id).sample);
    if (!e.ok) return "";
    const h = e.code.kind === "2d" ? e.code.h : e.code.w * 0.42;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${e.code.w} ${h}" width="100%" height="100%">${opsToSvg([codeOp(e.code, 0, 0, 1, h, "currentColor")])}</svg>`;
  }, [id]);
  return <span aria-hidden className="block h-9 w-14 shrink-0" dangerouslySetInnerHTML={{ __html: svg }} />;
}

/** เลือกชนิดโค้ด พร้อมผลเทียบว่าชนิดไหนอ่านง่ายกับข้อมูลและขนาดปัจจุบัน */
export function SymbologyPicker({ value, list, onChange }: { value: SymbologyId; list: Comparison[]; onChange: (id: SymbologyId) => void }) {
  const kind = getSymbology(value).kind;
  const [tab, setTab] = useState<"1d" | "2d">(kind);
  const [seen, setSeen] = useState(value);
  if (seen !== value) {
    // เปลี่ยนชนิดจากที่อื่น (เทมเพลต/คำแนะนำ) ให้แท็บตามไปด้วย
    setSeen(value);
    setTab(kind);
  }
  const rec = recommend(list, value);
  const now = list.find((c) => c.sym.id === value);

  return (
    <div className="space-y-3">
      {rec && now && (
        <Notice
          tone={now.level === "fair" ? "warn" : "bad"}
          action={
            <Button className="shrink-0" onClick={() => onChange(rec.sym.id)}>
              เปลี่ยนเป็น {rec.sym.label}
            </Button>
          }
        >
          {now.level === "unusable"
            ? `${now.sym.label} ใช้กับข้อมูลนี้ไม่ได้`
            : `ข้อมูลยาว ทำให้ ${now.sym.label} เหลือความกว้างเส้นแค่ ${now.moduleMm?.toFixed(2)} มม.`}{" "}
          ใช้ {rec.sym.label} จะได้ {rec.moduleMm?.toFixed(2)} มม.
        </Notice>
      )}
      <Segmented
        hideLabel
        label="กลุ่มชนิดโค้ด"
        value={tab}
        onChange={setTab}
        options={[
          { id: "1d", label: "แบบเส้น (บาร์โค้ด)" },
          { id: "2d", label: "แบบจุด (ข้อความยาวได้)" },
        ]}
      />
      <div role="group" aria-label="ชนิดโค้ด" className="grid gap-2 sm:grid-cols-2">
        {list
          .filter((c) => c.sym.kind === tab)
          .map(({ sym, level, reason }) => (
            <button
              key={sym.id}
              type="button"
              aria-pressed={sym.id === value}
              title={reason}
              onClick={() => onChange(sym.id)}
              className={cx(
                "flex items-center gap-3 rounded-md border p-2.5 text-left",
                sym.id === value ? "border-brand bg-brand-soft ring-brand ring-1" : "border-line hover:border-field",
              )}
            >
              <Thumb id={sym.id} />
              <span className="min-w-0">
                <span className="block font-medium">{sym.label}</span>
                <span className="text-mute block text-sm leading-snug">{sym.use}</span>
                <span className={cx("block text-sm font-medium", LEVEL[level].cls)}>{LEVEL[level].text}</span>
              </span>
            </button>
          ))}
      </div>
    </div>
  );
}
