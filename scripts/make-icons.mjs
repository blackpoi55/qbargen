// วาดไอคอนแอปจาก SVG ชุดเดียว รันด้วย npm run icons เมื่อแก้รูป
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const pub = join(root, "public", "icons");
const app = join(root, "src", "app");
mkdirSync(pub, { recursive: true });

// แท่งบาร์โค้ดมีเส้นสแกนพาดกลาง พื้นที่วาด 512x512
const BARS = [[0, 34], [54, 16], [90, 16], [126, 46], [192, 16], [228, 34], [282, 18]];
function svg({ radius, scale }) {
  const w = 300, h = 236;
  const bars = BARS.map(([x, bw]) => `<rect x="${x}" width="${bw}" height="${h}"/>`).join("");
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
<rect width="512" height="512" rx="${radius}" fill="#0a675e"/>
<g transform="translate(256 256) scale(${scale}) translate(${-w / 2} ${-h / 2})">
<g fill="#fff">${bars}</g>
<rect x="-44" y="${h / 2 - 22}" width="${w + 88}" height="44" fill="#0a675e"/>
<rect x="-34" y="${h / 2 - 9}" width="${w + 68}" height="18" rx="9" fill="#ffd166"/>
</g></svg>`);
}
const png = (src, size) => sharp(src, { density: 300 }).resize(size, size).png({ compressionLevel: 9 }).toBuffer();

const rounded = svg({ radius: 104, scale: 1 });
const full = svg({ radius: 0, scale: 0.98 });
const maskable = svg({ radius: 0, scale: 0.82 }); // Android ตัดขอบเป็นวงกลม เนื้อหาต้องอยู่ใน 80% กลางภาพ
const small = svg({ radius: 104, scale: 1.12 });

writeFileSync(join(pub, "icon-192.png"), await png(rounded, 192));
writeFileSync(join(pub, "icon-512.png"), await png(rounded, 512));
writeFileSync(join(pub, "maskable-512.png"), await png(maskable, 512));
writeFileSync(join(app, "apple-icon.png"), await sharp(await png(full, 180)).flatten({ background: "#0a675e" }).png().toBuffer());
writeFileSync(join(app, "icon.svg"), small);

// favicon.ico = PNG 32 และ 48 ห่อด้วยหัวไฟล์ ICO
const imgs = await Promise.all([32, 48].map(async (s) => ({ s, data: await png(small, s) })));
const head = Buffer.alloc(6 + 16 * imgs.length);
head.writeUInt16LE(1, 2);
head.writeUInt16LE(imgs.length, 4);
let at = head.length;
imgs.forEach(({ s, data }, i) => {
  const o = 6 + 16 * i;
  head.writeUInt8(s, o);
  head.writeUInt8(s, o + 1);
  head.writeUInt16LE(1, o + 4);
  head.writeUInt16LE(32, o + 6);
  head.writeUInt32LE(data.length, o + 8);
  head.writeUInt32LE(at, o + 12);
  at += data.length;
});
writeFileSync(join(app, "favicon.ico"), Buffer.concat([head, ...imgs.map((x) => x.data)]));
