/**
 * เครื่องยิง USB ทำตัวเป็นคีย์บอร์ด ถ้า Windows อยู่ภาษาไทย รหัส 1004 จะกลายเป็น "ๅจจภ"
 * ตารางนี้แปลงกลับตามแป้นเกษมณี
 */
const TH = "ๅ/-ภถุึคตจขชๆไำพะัีรนยบลฃฟหกดเ้่าสวงผปแอิืทมใฝ" + "+๑๒๓๔ู฿๕๖๗๘๙๐\"ฎฑธํ๊ณฯญฐ,ฅฤฆฏโฌ็๋ษศซ.()ฉฮฺ์?ฒฬฦ";
const EN = "1234567890-=qwertyuiop[]\\asdfghjkl;'zxcvbnm,./" + "!@#$%^&*()_+QWERTYUIOP{}|ASDFGHJKL:\"ZXCVBNM<>?";

const MAP = new Map(Array.from(TH, (c, i) => [c, EN[i]] as const));

export function fixThaiLayout(s: string): { text: string; fixed: boolean } {
  if (!/[฀-๿]/.test(s)) return { text: s, fixed: false };
  return { text: Array.from(s, (c) => MAP.get(c) ?? c).join(""), fixed: true };
}
