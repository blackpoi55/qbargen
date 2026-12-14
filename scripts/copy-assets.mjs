// คัดลอกฟอนต์และตัวอ่านบาร์โค้ด (wasm) มาไว้ใน public/ เพื่อไม่ต้องโหลดจากเว็บอื่นตอนใช้งาน
import { copyFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const mod = (...p) => join(root, "node_modules", ...p);
const out = join(root, "public", "fonts");
mkdirSync(out, { recursive: true });

for (const [pkg, name] of [
  ["sarabun", "Sarabun"],
  ["ibm-plex-sans-thai", "IBMPlexSansThai"],
  ["kanit", "Kanit"],
]) {
  for (const w of ["400Regular", "700Bold"]) {
    copyFileSync(mod("@expo-google-fonts", pkg, w, `${name}_${w}.ttf`), join(out, `${name}_${w}.ttf`));
  }
  copyFileSync(mod("@expo-google-fonts", pkg, "LICENSE_FONT"), join(out, `${name}-LICENSE.txt`));
}
copyFileSync(mod("zxing-wasm", "dist", "reader", "zxing_reader.wasm"), join(root, "public", "zxing_reader.wasm"));

// ฟอนต์ของหน้าเว็บ (next/font/local)
const ui = join(root, "src", "app", "fonts");
mkdirSync(ui, { recursive: true });
for (const w of ["400Regular", "500Medium", "600SemiBold"]) {
  copyFileSync(mod("@expo-google-fonts", "ibm-plex-sans-thai", w, `IBMPlexSansThai_${w}.ttf`), join(ui, `${w}.ttf`));
}
