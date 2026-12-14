import { encode, readability, type Ecc } from "./barcode";
import { getFont, type FontId } from "./fonts";
import { codeOp, type LabelWarning } from "./label";
import type { Op, Scene } from "./scene";
import type { SymbologyId } from "./symbologies";
import { fitText, PT, shape } from "./text";

export type ContentKind = "text" | "url" | "wifi" | "vcard" | "tel" | "email";
export type QrStyle = "square" | "rounded" | "dots";

export interface SingleDesign {
  symbology: SymbologyId;
  kind: ContentKind;
  /** ค่าที่กรอกของเนื้อหาแต่ละแบบ แยกกันเพื่อไม่ให้หายเวลาสลับ */
  fields: Record<string, string>;
  caption: string;
  showHuman: boolean;
  ink: string;
  paper: string;
  moduleMm: number;
  /** ด้านกว้างสุดของโค้ดแบบจุด (มม.) */
  codeSize: number;
  /** กว้างรวมไม่เกินเท่านี้ (มม.) ถ้าข้อความยาวแท่งจะถูกบีบลง */
  maxWidth: number;
  inkSpread: number;
  barHeight: number;
  ecc: Ecc;
  qrStyle: QrStyle;
  logo: string | null;
  font: FontId;
  textPt: number;
}

export const DEFAULT_SINGLE: SingleDesign = {
  symbology: "code128",
  kind: "text",
  fields: { text: "1004-087-0222" },
  caption: "",
  showHuman: true,
  ink: "#000000",
  paper: "#ffffff",
  moduleMm: 0.38,
  codeSize: 28,
  maxWidth: 90,
  inkSpread: 0,
  barHeight: 18,
  ecc: "M",
  qrStyle: "square",
  logo: null,
  font: "sarabun",
  textPt: 11,
};

const wifiEsc = (s: string) => s.replace(/([\;,:"])/g, "\\$1");
const vcardEsc = (s: string) => s.replace(/([\;,])/g, "\\$1").replace(/\n/g, "\\n");

/** แปลงช่องกรอกเป็นข้อความที่จะเข้ารหัส */
export function buildContent(d: SingleDesign): string {
  const f = (k: string) => (d.fields[k] ?? "").trim();
  if (d.symbology !== "qrcode") return f("text");
  switch (d.kind) {
    case "text":
      return f("text");
    case "url": {
      const u = f("url");
      return !u || /^[a-z][a-z0-9+.-]*:/i.test(u) ? u : `https://${u}`;
    }
    case "wifi": {
      const ssid = f("ssid");
      if (!ssid) return "";
      const type = d.fields.wifiType || "WPA";
      const pass = d.fields.wifiPass ?? "";
      return `WIFI:T:${type};S:${wifiEsc(ssid)};${type === "nopass" ? "" : `P:${wifiEsc(pass)};`};`;
    }
    case "vcard": {
      const name = f("vName");
      if (!name) return "";
      const lines = [
        "BEGIN:VCARD", "VERSION:3.0", `N:${vcardEsc(name)};;;;`, `FN:${vcardEsc(name)}`,
        f("vOrg") && `ORG:${vcardEsc(f("vOrg"))}`,
        f("vTitle") && `TITLE:${vcardEsc(f("vTitle"))}`,
        f("vTel") && `TEL:${f("vTel")}`,
        f("vEmail") && `EMAIL:${f("vEmail")}`,
        "END:VCARD",
      ];
      return lines.filter(Boolean).join("\r\n");
    }
    case "tel":
      return f("tel") ? `tel:${f("tel").replace(/[\s-]/g, "")}` : "";
    case "email":
      return f("email") ? `mailto:${f("email")}${f("subject") ? `?subject=${encodeURIComponent(f("subject"))}` : ""}` : "";
  }
}

export interface SingleResult {
  scene: Scene | null;
  value: string;
  moduleMm: number;
  warnings: LabelWarning[];
}

export function buildSingle(d: SingleDesign): SingleResult {
  const isQr = d.symbology === "qrcode";
  const logo = isQr ? d.logo : null;
  const enc = encode(d.symbology, buildContent(d), logo ? "H" : d.ecc);
  if (!enc.ok) return { scene: null, value: "", moduleMm: 0, warnings: [{ level: "error", text: enc.error }] };
  const { code } = enc;
  const want = code.kind === "2d" ? d.codeSize / Math.max(code.w, code.h) : d.moduleMm;
  const m = Math.min(want, d.maxWidth / (code.w + code.quiet * 2));
  const warnings: LabelWarning[] = colorWarnings(d.ink, d.paper);
  const r = readability(code.kind, m);
  if (r !== "good") {
    warnings.push({
      level: r === "poor" ? "error" : "warn",
      text: r === "poor" ? `เส้นถี่เกินไป (${m.toFixed(2)} มม.) พิมพ์แล้วเส้นจะติดกัน สแกนไม่ได้` : `แท่งค่อนข้างเล็ก (${m.toFixed(2)} มม.) ควรทดลองพิมพ์ก่อน`,
    });
  }

  const codeW = code.w * m;
  const codeH = code.kind === "2d" ? code.h * m : d.barHeight;
  const quiet = code.quiet * m;
  const ops: Op[] = [];
  const font = (b: boolean) => getFont(d.font, b);
  const human =
    d.showHuman && (!isQr || d.kind === "text" || d.kind === "url" || d.kind === "tel")
      ? code.value.replace(/^tel:/, "")
      : "";
  // โค้ดแบบจุดมักแคบกว่าข้อความ ขยายพื้นให้ข้อความอ่านได้ครบ
  const textW = Math.max(0, ...[human && shape(font(false), human, d.textPt).width, d.caption.trim() && shape(font(true), d.caption, d.textPt).width].map(Number));
  const W = Math.max(codeW + quiet * 2, code.kind === "2d" ? Math.min(textW + 4, d.maxWidth, 60) : 0);
  const x0 = (W - codeW) / 2;

  let y = code.kind === "2d" ? quiet : Math.min(quiet, 3);
  if (d.caption.trim()) {
    y = 2;
    const t = fitText(font(true), d.caption, d.textPt, W - 3, 3);
    if (t.clipped) warnings.push({ level: "warn", text: "ข้อความหัวเรื่องยาวเกิน ถูกตัด" });
    const lh = t.sizePt * PT * 1.35;
    for (const line of t.lines) {
      ops.push({ t: "text", x: (W - line.width) / 2, y: y + lh * 0.78, line, sizePt: t.sizePt, font: d.font, bold: true, fill: d.ink });
      y += lh;
    }
    y += code.kind === "2d" ? quiet : 1;
  }

  if (code.matrix && isQr && (d.qrStyle !== "square" || logo)) {
    ops.push(...qrOps(code.matrix, d, logo, x0, y, m));
  } else {
    ops.push(codeOp(code, x0, y, m, codeH, d.ink, d.inkSpread));
  }
  y += codeH;

  if (human) {
    const lh0 = code.kind === "2d" ? quiet * 0.6 : 0.6;
    const t = fitText(font(false), human, d.textPt, W - 2, code.kind === "2d" ? 6 : 2);
    if (t.clipped) warnings.push({ level: "warn", text: "ข้อความใต้โค้ดยาวเกินพื้นที่ แสดงได้ไม่ครบ" });
    const lh = t.sizePt * PT * 1.35;
    y += lh0;
    for (const line of t.lines) {
      ops.push({ t: "text", x: (W - line.width) / 2, y: y + lh * 0.78, line, sizePt: t.sizePt, font: d.font, bold: false, fill: d.ink });
      y += lh;
    }
    y += 1.5;
  } else {
    y += code.kind === "2d" ? quiet : Math.min(quiet, 3);
  }

  ops.unshift({ t: "rect", x: 0, y: 0, w: W, h: y, fill: d.paper });
  return { scene: { w: W, h: y, ops }, value: code.value, moduleMm: m, warnings };
}

function rrect(x: number, y: number, w: number, r: number, reverse = false): string {
  const s = w - 2 * r;
  return reverse
    ? `M${x + r} ${y}a${r} ${r} 0 0 0 ${-r} ${r}v${s}a${r} ${r} 0 0 0 ${r} ${r}h${s}a${r} ${r} 0 0 0 ${r} ${-r}v${-s}a${r} ${r} 0 0 0 ${-r} ${-r}z`
    : `M${x + r} ${y}h${s}a${r} ${r} 0 0 1 ${r} ${r}v${s}a${r} ${r} 0 0 1 ${-r} ${r}h${-s}a${r} ${r} 0 0 1 ${-r} ${-r}v${-s}a${r} ${r} 0 0 1 ${r} ${-r}z`;
}

function qrOps(q: { size: number; dark: (x: number, y: number) => boolean }, d: SingleDesign, logo: string | null, ox: number, oy: number, m: number): Op[] {
  const n = q.size;
  // พื้นที่โลโก้ไม่เกิน ~22% ของด้าน ซึ่งระดับแก้ไขข้อผิดพลาด H ยังกู้ได้
  let hole = logo ? Math.max(5, Math.floor(n * 0.22)) : 0;
  if (hole && (n - hole) % 2) hole--;
  const h0 = (n - hole) / 2;
  const inHole = (x: number, y: number) => hole > 0 && x >= h0 && x < h0 + hole && y >= h0 && y < h0 + hole;
  const inFinder = (x: number, y: number) => (x < 7 && y < 7) || (x >= n - 7 && y < 7) || (x < 7 && y >= n - 7);

  const ops: Op[] = [];
  if (d.qrStyle === "square") {
    const rects: [number, number, number, number][] = [];
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) if (q.dark(x, y) && !inHole(x, y)) rects.push([ox + x * m, oy + y * m, m, m]);
    ops.push({ t: "bars", fill: d.ink, rects });
  } else {
    const round = d.qrStyle === "dots";
    let path = "";
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        if (!q.dark(x, y) || inHole(x, y) || inFinder(x, y)) continue;
        path += round ? rrect(x + 0.04, y + 0.04, 0.92, 0.46) : rrect(x, y, 1, 0.3);
      }
    const r = round ? 2.2 : 1.6;
    for (const [fx, fy] of [[0, 0], [n - 7, 0], [0, n - 7]]) {
      path += rrect(fx, fy, 7, r) + rrect(fx + 1, fy + 1, 5, r - 0.8, true) + rrect(fx + 2, fy + 2, 3, r * 0.5);
    }
    ops.push({ t: "path", x: ox, y: oy, scale: m, d: path, fill: d.ink });
  }
  if (logo) {
    const s = (hole - 0.6) * m;
    const at = (h0 + 0.3) * m;
    ops.push({ t: "image", x: ox + at, y: oy + at, w: s, h: s, png: logo });
  }
  return ops;
}

const channel = (hex: string, i: number) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) / 255;
const luma = (hex: string) => 0.299 * channel(hex, 0) + 0.587 * channel(hex, 1) + 0.114 * channel(hex, 2);

export function colorWarnings(ink: string, paper: string): LabelWarning[] {
  const diff = luma(paper) - luma(ink);
  if (diff < 0) return [{ level: "error", text: "สีโค้ดอ่อนกว่าพื้น เครื่องสแกนหลายรุ่นอ่านไม่ได้ ให้สลับสี" }];
  if (diff < 0.4) return [{ level: "error", text: "สีโค้ดกับสีพื้นใกล้กันเกินไป" }];
  // เครื่องยิงทั่วไปใช้แสงแดง สีแดง/ส้มจะดูเหมือนสีขาว
  if (channel(paper, 0) - channel(ink, 0) < 0.4) return [{ level: "warn", text: "เครื่องยิงแสงแดงมองไม่เห็นสีโทนแดงและส้ม ให้ใช้สีเข้มโทนดำ น้ำเงิน หรือเขียว" }];
  return [];
}
