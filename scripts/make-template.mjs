// สร้าง public/qbargen-template.xlsx (ไฟล์ต้นแบบสำหรับกรอกรายการป้ายยา) รันด้วย npm run template
// แผ่นแรกมีแต่หัวตาราง ตัวอย่างอยู่แผ่นที่สอง กันเผลอพิมพ์ยาตัวอย่างปนไปกับของจริง
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { strToU8, zipSync } from "fflate";

const HEAD = ["รหัส", "ชื่อยา", "ความแรง / วิธีใช้", "Lot", "วันหมดอายุ", "จำนวนดวง"];
const WIDTH = [22, 34, 46, 14, 16, 12];
const EXAMPLE = [
  ["00123", "พาราเซตามอล (ตัวอย่าง)", "500 มก. กินครั้งละ 1 เม็ด ทุก 4-6 ชั่วโมง", "A2401", "31/12/2027", 10],
  ["1004-087-0001", "ยาน้ำแก้ไอ (ตัวอย่าง)", "60 มล. จิบเมื่อมีอาการไอ", "", "06/2027", 5],
  ["DRUG-0003", "ผ้าก๊อซ (ตัวอย่าง)", "", "", "", 20],
];
const HELP = [
  "วิธีกรอก",
  "1. กรอกในแผ่น \"รายการ\" แถวละ 1 รายการ เริ่มจากแถวที่ 2",
  "2. ต้องมีรหัสเสมอ ช่องอื่นเว้นว่างได้",
  "3. ช่องรหัสตั้งเป็นข้อความไว้แล้ว เลข 0 ข้างหน้าจึงไม่หาย ถ้าคัดลอกมาจากไฟล์อื่น ให้วางแบบ \"ค่าเท่านั้น\"",
  "4. จำนวนดวงคือจำนวนป้ายที่พิมพ์ของรายการนั้น ใส่ได้ 1 ถึง 5000",
  "5. บันทึกเป็น .xlsx แล้วกด \"นำเข้า Excel / CSV\" ในเว็บ",
];

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const ref = (c, r) => `${"ABCDEF"[c]}${r}`;
const cell = (v, c, r, s) =>
  v === "" ? `<c r="${ref(c, r)}" s="${s}"/>`
  : typeof v === "number" ? `<c r="${ref(c, r)}" s="${s}"><v>${v}</v></c>`
  : `<c r="${ref(c, r)}" s="${s}" t="inlineStr"><is><t>${esc(v)}</t></is></c>`;
const row = (vals, r, style) => `<row r="${r}">${vals.map((v, c) => cell(v, c, r, style(c))).join("")}</row>`;
// สไตล์: 1 = หัวตาราง, 2 = ข้อความ (@), 3 = จำนวนเต็ม, 4 = ตัวหนา
const body = (c) => (c === 5 ? 3 : 2);
const cols = `<cols>${WIDTH.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" style="${body(i)}" customWidth="1"/>`).join("")}</cols>`;
const X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const NS = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"';
const REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const frozen = (selected) =>
  `<sheetViews><sheetView${selected ? ' tabSelected="1"' : ""} workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A2" sqref="A2"/></sheetView></sheetViews>`;

const list = `${X}<worksheet ${NS}>${frozen(true)}${cols}<sheetData>${row(HEAD, 1, () => 1)}</sheetData>
<dataValidations count="1"><dataValidation type="whole" allowBlank="1" showErrorMessage="1" errorTitle="จำนวนดวง" error="ใส่จำนวนเต็ม 1 ถึง 5000" sqref="F2:F5001"><formula1>1</formula1><formula2>5000</formula2></dataValidation></dataValidations></worksheet>`;
const example = `${X}<worksheet ${NS}>${frozen(false)}${cols}<sheetData>${row(HEAD, 1, () => 1)}${EXAMPLE.map((r, i) => row(r, i + 2, body)).join("")}${HELP.map((t, i) => `<row r="${i + 7}">${cell(t, 0, i + 7, i === 0 ? 4 : 0)}</row>`).join("")}</sheetData></worksheet>`;

const files = {
  "[Content_Types].xml": `${X}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`,
  "_rels/.rels": `${X}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
  "xl/workbook.xml": `${X}<workbook ${NS} xmlns:r="${REL}"><sheets><sheet name="รายการ" sheetId="1" r:id="rId1"/><sheet name="ตัวอย่างและวิธีกรอก" sheetId="2" r:id="rId2"/></sheets></workbook>`,
  "xl/_rels/workbook.xml.rels": `${X}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${REL}/worksheet" Target="worksheets/sheet2.xml"/><Relationship Id="rId3" Type="${REL}/styles" Target="styles.xml"/></Relationships>`,
  "xl/styles.xml": `${X}<styleSheet ${NS}><fonts count="3"><font><sz val="11"/><name val="Tahoma"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Tahoma"/></font><font><b/><sz val="11"/><name val="Tahoma"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF0A675E"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="5"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="49" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyNumberFormat="1"/><xf numFmtId="49" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="1" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`,
  "xl/worksheets/sheet1.xml": list,
  "xl/worksheets/sheet2.xml": example,
};
const out = join(dirname(fileURLToPath(import.meta.url)), "..", "public", "qbargen-template.xlsx");
writeFileSync(out, zipSync(Object.fromEntries(Object.entries(files).map(([k, v]) => [k, strToU8(v)])), { mtime: new Date("2026-01-01T00:00:00") }));
