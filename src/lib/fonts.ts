import fontkit from "@pdf-lib/fontkit";

export type FontId = "sarabun" | "plex" | "kanit";

export const FONTS: { id: FontId; label: string; file: string }[] = [
  { id: "sarabun", label: "Sarabun", file: "Sarabun" },
  { id: "plex", label: "IBM Plex Sans Thai", file: "IBMPlexSansThai" },
  { id: "kanit", label: "Kanit", file: "Kanit" },
];

export interface Glyph {
  id: number;
  path: { toSVG(): string };
}
export interface FkFont {
  unitsPerEm: number;
  ascent: number;
  descent: number;
  layout(text: string): {
    glyphs: Glyph[];
    positions: { xAdvance: number; yAdvance: number; xOffset: number; yOffset: number }[];
  };
  getGlyph(id: number): Glyph;
}

export interface LoadedFont {
  key: string;
  bytes: Uint8Array;
  fk: FkFont;
  glyphPath(id: number): string;
}

const loaded = new Map<string, LoadedFont>();

export const fontKey = (id: FontId, bold: boolean) => `${id}-${bold ? "700" : "400"}`;

export function fontFile(id: FontId, bold: boolean): string {
  const f = FONTS.find((x) => x.id === id) ?? FONTS[0];
  return `${f.file}_${bold ? "700Bold" : "400Regular"}.ttf`;
}

export function registerFont(id: FontId, bold: boolean, bytes: Uint8Array): void {
  const fk = (fontkit as unknown as { create(b: Uint8Array): FkFont }).create(bytes);
  const paths = new Map<number, string>();
  const key = fontKey(id, bold);
  loaded.set(key, {
    key,
    bytes,
    fk,
    glyphPath(gid) {
      let p = paths.get(gid);
      if (p === undefined) paths.set(gid, (p = fk.getGlyph(gid).path.toSVG()));
      return p;
    },
  });
}

export function getFont(id: FontId, bold: boolean): LoadedFont {
  const f = loaded.get(fontKey(id, bold));
  if (!f) throw new Error(`ยังไม่ได้โหลดฟอนต์ ${id}`);
  return f;
}

const pending = new Map<FontId, Promise<void>>();

/** โหลดฟอนต์ตัวปกติและตัวหนาในเบราว์เซอร์ เรียกซ้ำได้ */
export function ensureFont(id: FontId): Promise<void> {
  let p = pending.get(id);
  if (!p) {
    p = Promise.all(
      [false, true].map(async (bold) => {
        const res = await fetch(`/fonts/${fontFile(id, bold)}`);
        if (!res.ok) throw new Error(`โหลดฟอนต์ไม่สำเร็จ (${res.status})`);
        registerFont(id, bold, new Uint8Array(await res.arrayBuffer()));
      }),
    ).then(() => undefined);
    p.catch(() => pending.delete(id));
    pending.set(id, p);
  }
  return p;
}

export const isFontReady = (id: FontId) => loaded.has(fontKey(id, false)) && loaded.has(fontKey(id, true));
