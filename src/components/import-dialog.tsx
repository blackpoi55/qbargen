"use client";

import { useState } from "react";
import { analyze, COLUMNS, MAX_QTY, toItems, type Column } from "@/lib/importer";
import { blankItem, useStore } from "@/lib/store";
import { Button, Dialog, Field, NumberInput, Select, Switch, toast } from "./ui";

const ORDER: Column[] = ["code", "name", "detail", "lot", "exp", "qty"];

/** ตรวจการจับคู่คอลัมน์ก่อนนำเข้า */
export function ImportDialog({ rows, onClose }: { rows: string[][]; onClose: () => void }) {
  const count = useStore((s) => s.items.length);
  const [table, setTable] = useState(() => analyze(rows));
  const [qty, setQty] = useState(1);
  const width = Math.max(0, ...table.rows.map((r) => r.length));
  const items = toItems(table, blankItem, qty);
  const letter = (i: number) => {
    const head = table.hasHeader ? table.rows[0]?.[i] : "";
    return head || `คอลัมน์ ${i + 1}`;
  };

  function commit(replace: boolean) {
    const s = useStore.getState();
    if (replace) s.setItems(items);
    else s.addItems(items);
    toast(`นำเข้า ${items.length} รายการแล้ว`);
    onClose();
  }

  return (
    <Dialog open onClose={onClose} title="ตรวจข้อมูลก่อนนำเข้า" wide>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
        {ORDER.map((id) => (
          <Field key={id} label={COLUMNS.find((c) => c.id === id)!.label}>
            <Select
              value={table.mapping[id] ?? ""}
              onChange={(e) => {
                const v = e.target.value;
                setTable({ ...table, mapping: { ...table.mapping, [id]: v === "" ? undefined : Number(v) } });
              }}
            >
              <option value="">ไม่ใช้</option>
              {Array.from({ length: width }, (_, i) => (
                <option key={i} value={i}>{letter(i)}</option>
              ))}
            </Select>
          </Field>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap items-end gap-x-8 gap-y-2">
        <Switch label="แถวแรกเป็นหัวตาราง" checked={table.hasHeader} onChange={(hasHeader) => setTable({ ...table, hasHeader })} />
        {table.mapping.qty === undefined && (
          <Field label="จำนวนดวงต่อรายการ"><NumberInput className="w-32" value={qty} min={1} max={MAX_QTY} onChange={setQty} /></Field>
        )}
      </div>

      <div className="border-line mt-4 max-h-72 overflow-auto rounded-md border">
        <table className="w-full text-left text-[0.95rem]">
          <thead className="bg-canvas sticky top-0">
            <tr>{ORDER.map((id) => <th key={id} className="px-3 py-2 font-medium whitespace-nowrap">{COLUMNS.find((c) => c.id === id)!.label}</th>)}</tr>
          </thead>
          <tbody>
            {items.slice(0, 50).map((i, n) => (
              <tr key={n} className="border-line border-t">
                {ORDER.map((id) => <td key={id} className="px-3 py-1.5 tabular-nums">{i[id]}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-mute mt-2 text-sm">{items.length > 50 ? `แสดง 50 จาก ${items.length} รายการ` : `${items.length} รายการ`}</p>

      <div className="mt-4 flex flex-wrap justify-end gap-2">
        <Button onClick={onClose}>ยกเลิก</Button>
        {count > 0 && <Button disabled={!items.length} onClick={() => commit(true)}>แทนที่ของเดิม ({count})</Button>}
        <Button variant="primary" disabled={!items.length} onClick={() => commit(false)}>{count > 0 ? "เพิ่มต่อท้าย" : "นำเข้า"} {items.length} รายการ</Button>
      </div>
    </Dialog>
  );
}
