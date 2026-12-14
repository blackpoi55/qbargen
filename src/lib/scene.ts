import { getFont, type FontId } from "./fonts";
import { PT, type ShapedText } from "./text";

/** คำสั่งวาดหน่วย มม. จุดเริ่มอยู่มุมซ้ายบน ใช้ร่วมกันทั้งตัวอย่างบนจอ, SVG, PNG และ PDF */
export type Op =
  | { t: "rect"; x: number; y: number; w: number; h: number; fill: string }
  | { t: "border"; x: number; y: number; w: number; h: number; stroke: string; width: number; dash?: [number, number]; r?: number }
  | { t: "bars"; rects: [number, number, number, number][]; fill: string }
  | { t: "path"; x: number; y: number; scale: number; d: string; fill: string }
  | { t: "text"; x: number; y: number; line: ShapedText; sizePt: number; font: FontId; bold: boolean; fill: string }
  | { t: "image"; x: number; y: number; w: number; h: number; png: string };

export interface Scene {
  w: number;
  h: number;
  ops: Op[];
}

const n = (v: number) => String(Math.round(v * 10000) / 10000);
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function opsToSvg(ops: Op[]): string {
  return ops.map(opToSvg).join("");
}

function opToSvg(o: Op): string {
  switch (o.t) {
    case "rect":
      return `<rect x="${n(o.x)}" y="${n(o.y)}" width="${n(o.w)}" height="${n(o.h)}" fill="${esc(o.fill)}"/>`;
    case "border":
      return `<rect x="${n(o.x)}" y="${n(o.y)}" width="${n(o.w)}" height="${n(o.h)}"${o.r ? ` rx="${n(o.r)}"` : ""} fill="none" stroke="${esc(o.stroke)}" stroke-width="${n(o.width)}"${o.dash ? ` stroke-dasharray="${o.dash.join(" ")}"` : ""}/>`;
    case "bars":
      return `<path fill="${esc(o.fill)}" d="${o.rects.map(([x, y, w, h]) => `M${n(x)} ${n(y)}h${n(w)}v${n(h)}h${n(-w)}z`).join("")}"/>`;
    case "path":
      return `<path fill="${esc(o.fill)}" transform="translate(${n(o.x)} ${n(o.y)}) scale(${o.scale})" d="${esc(o.d)}"/>`;
    case "image":
      return `<image x="${n(o.x)}" y="${n(o.y)}" width="${n(o.w)}" height="${n(o.h)}" href="${esc(o.png)}"/>`;
    case "text": {
      const font = getFont(o.font, o.bold);
      const k = (o.sizePt * PT) / font.fk.unitsPerEm;
      const body = o.line.glyphs
        .map((g) => {
          const d = font.glyphPath(g.id);
          return d ? `<path transform="translate(${n(g.x / k)} ${n(g.y / k)})" d="${d}"/>` : "";
        })
        .join("");
      return `<g role="img" aria-label="${esc(o.line.text)}" fill="${esc(o.fill)}" transform="translate(${n(o.x)} ${n(o.y)}) scale(${k} ${-k})">${body}</g>`;
    }
  }
}

export function sceneToSvg(s: Scene, size: { width: string; height: string } = { width: `${n(s.w)}mm`, height: `${n(s.h)}mm` }): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size.width}" height="${size.height}" viewBox="0 0 ${n(s.w)} ${n(s.h)}">${opsToSvg(s.ops)}</svg>`;
}

/** ย้ายตำแหน่งทั้งกลุ่ม */
export function translate(ops: Op[], dx: number, dy: number): Op[] {
  return ops.map((o) =>
    o.t === "bars"
      ? { ...o, rects: o.rects.map(([x, y, w, h]) => [x + dx, y + dy, w, h] as [number, number, number, number]) }
      : { ...o, x: o.x + dx, y: o.y + dy },
  );
}
