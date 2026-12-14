import type { Browser, Os } from "@/lib/platform";
import type { BarIcon } from "./mock";

export type GuideOs = Exclude<Os, "other">;
export type GuideBrowser = "chrome" | "edge" | "safari" | "samsung";

export interface Step {
  title: string;
  text: string;
  mock: { t: "bar"; icon: BarIcon; inside?: boolean } | { t: "menu"; label: string; plus?: boolean } | { t: "confirm"; label: string };
}

export const OS_LABEL: Record<GuideOs, string> = { android: "Android", ios: "iPhone / iPad", mac: "Mac", windows: "Windows" };
export const BROWSER_LABEL: Record<Browser, string> = {
  chrome: "Chrome", edge: "Edge", safari: "Safari", samsung: "Samsung Internet", firefox: "Firefox", line: "LINE", inapp: "แอปอื่น",
};

const chromeDesktop: Step[] = [
  {
    title: "กดไอคอนติดตั้งในช่องที่อยู่เว็บ",
    text: "อยู่ขวาสุดของช่องที่อยู่ รูปจอคอมมีลูกศรลง ถ้าไม่เห็น ให้กดจุดสามจุดมุมขวาบน เลือก \"แคสต์ บันทึก และแชร์\" (Cast, save, and share) แล้วเลือก \"ติดตั้งหน้าเป็นแอป\" (Install page as app)",
    mock: { t: "bar", icon: "install", inside: true },
  },
  { title: "กด \"ติดตั้ง\"", text: "แอปจะเปิดเป็นหน้าต่างของตัวเองทันที (ภาษาอังกฤษ: Install)", mock: { t: "confirm", label: "ติดตั้ง" } },
];
const edgeDesktop: Step[] = [
  {
    title: "กดจุดสามจุดมุมขวาบน",
    text: "อยู่ขวาสุดของแถบเครื่องมือ Edge ถ้าเห็นไอคอนติดตั้งในช่องที่อยู่เว็บ กดตรงนั้นแทนแล้วข้ามไปขั้นที่ 3 ได้เลย",
    mock: { t: "bar", icon: "more" },
  },
  {
    title: "เลือกติดตั้งไซต์นี้เป็นแอป",
    text: "อยู่ใน \"เครื่องมือเพิ่มเติม\" (More tools) แล้ว \"แอป\" (Apps) ชื่อเมนูภาษาอังกฤษคือ Install this site as an app",
    mock: { t: "menu", label: "ติดตั้งไซต์นี้เป็นแอป" },
  },
  { title: "กด \"ติดตั้ง\"", text: "Edge อาจถามต่อว่าจะปักหมุดที่แถบงานไหม เลือกไว้จะเปิดได้เร็วขึ้น", mock: { t: "confirm", label: "ติดตั้ง" } },
];
const iosEnd: Step[] = [
  {
    title: "เลือก \"เพิ่มไปยังหน้าจอโฮม\"",
    text: "เลื่อนรายการลงมาจนเจอ (Add to Home Screen) ถ้าไม่มี ให้เลื่อนลงล่างสุด แตะ \"แก้ไขการทำงาน\" แล้วแตะเครื่องหมายบวกหน้ารายการนี้",
    mock: { t: "menu", label: "เพิ่มไปยังหน้าจอโฮม", plus: true },
  },
  {
    title: "แตะ \"เพิ่ม\"",
    text: "อยู่มุมขวาบน (Add) ถ้ามีตัวเลือก \"เปิดเป็นแอปหน้าเว็บ\" ให้เปิดไว้ จากนั้นเปิดแอปตอนมีเน็ต 1 ครั้ง ครั้งต่อไปใช้แบบไม่มีเน็ตได้",
    mock: { t: "confirm", label: "เพิ่ม" },
  },
];

export const GUIDES: Record<GuideOs, Partial<Record<GuideBrowser, Step[]>>> = {
  android: {
    chrome: [
      { title: "แตะจุดสามจุดมุมขวาบน", text: "อยู่ข้างช่องที่อยู่เว็บใน Chrome", mock: { t: "bar", icon: "dots" } },
      {
        title: "เลือกติดตั้ง",
        text: "แตะ \"ติดตั้งและสร้างทางลัด\" (Install and create shortcut) แล้วแตะ \"ติดตั้ง\" บางรุ่นใช้ชื่อ \"เพิ่มลงในหน้าจอหลัก\" (Add to Home screen)",
        mock: { t: "menu", label: "ติดตั้งและสร้างทางลัด" },
      },
      { title: "แตะ \"ติดตั้ง\"", text: "รอสักครู่ ไอคอน QBarGen จะขึ้นบนหน้าจอหลักหรือในรายการแอป", mock: { t: "confirm", label: "ติดตั้ง" } },
    ],
    samsung: [
      { title: "แตะปุ่มเมนู", text: "ขีดสามขีดมุมขวาล่างของ Samsung Internet ถ้าเห็นไอคอนติดตั้งในช่องที่อยู่เว็บ แตะตรงนั้นแทนได้เลย", mock: { t: "bar", icon: "burger" } },
      { title: "เพิ่มไว้ที่หน้าจอหลัก", text: "แตะ \"เพิ่มหน้าไปยัง\" (Add page to) แล้วเลือก \"หน้าจอหลัก\" (Home screen)", mock: { t: "menu", label: "หน้าจอหลัก" } },
      { title: "แตะ \"เพิ่ม\"", text: "บางรุ่นเขียนว่า \"ติดตั้ง\" ไอคอน QBarGen จะขึ้นบนหน้าจอหลัก", mock: { t: "confirm", label: "เพิ่ม" } },
    ],
  },
  ios: {
    safari: [
      {
        title: "แตะปุ่มแชร์",
        text: "รูปสี่เหลี่ยมมีลูกศรชี้ขึ้น อยู่แถบล่างหรือแถบบนของ Safari ถ้าไม่เห็น ให้แตะปุ่มเมนูหน้าข้างช่องที่อยู่เว็บก่อน แล้วแตะ \"แชร์\"",
        mock: { t: "bar", icon: "share" },
      },
      ...iosEnd,
    ],
    chrome: [{ title: "แตะปุ่มแชร์", text: "รูปสี่เหลี่ยมมีลูกศรชี้ขึ้น อยู่ขวาสุดของช่องที่อยู่เว็บใน Chrome", mock: { t: "bar", icon: "share", inside: true } }, ...iosEnd],
  },
  mac: {
    chrome: chromeDesktop,
    safari: [
      { title: "กดปุ่มแชร์", text: "อยู่แถบบนของ Safari หรือใช้เมนู \"ไฟล์\" (File) แทนได้ ต้องเป็น macOS Sonoma 14 ขึ้นไป", mock: { t: "bar", icon: "share" } },
      { title: "เลือก \"เพิ่มไปยัง Dock\"", text: "ชื่อภาษาอังกฤษคือ Add to Dock", mock: { t: "menu", label: "เพิ่มไปยัง Dock" } },
      { title: "กด \"เพิ่ม\"", text: "ไอคอน QBarGen จะไปอยู่ใน Dock เปิดแอปตอนมีเน็ต 1 ครั้ง ครั้งต่อไปใช้แบบไม่มีเน็ตได้", mock: { t: "confirm", label: "เพิ่ม" } },
    ],
    edge: edgeDesktop,
  },
  windows: { chrome: chromeDesktop, edge: edgeDesktop },
};
