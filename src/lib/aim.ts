export interface Box { x: number; y: number; w: number; h: number }
export interface Point { x: number; y: number }

/** กรอบเล็งเทียบกับกล่องภาพกล้อง */
export const AIM = { w: 0.86, h: 0.56 };
/** อ่านเผื่อรอบกรอบเล็กน้อย โค้ดที่ชิดขอบจะได้ยังมีช่องว่างข้างแท่ง */
const MARGIN = 0.05;

/** ส่วนของภาพจริงที่อยู่ในกรอบเล็ง เมื่อวิดีโอแสดงเต็มกล่องแบบ object-fit: cover */
export function aimRegion(video: { w: number; h: number }, box: { w: number; h: number }): Box {
  const scale = Math.max(box.w / video.w, box.h / video.h);
  const w = Math.min(video.w, (box.w * Math.min(1, AIM.w + MARGIN * 2)) / scale);
  const h = Math.min(video.h, (box.h * Math.min(1, AIM.h + MARGIN * 2)) / scale);
  return { x: Math.round((video.w - w) / 2), y: Math.round((video.h - h) / 2), w: Math.round(w), h: Math.round(h) };
}

/** เห็นหลายโค้ดพร้อมกัน เอาอันที่ใกล้กลางกรอบที่สุดอันเดียว กันอ่านป้ายข้าง ๆ */
export function nearestToCenter<T extends { position: { topLeft: Point; topRight: Point; bottomRight: Point; bottomLeft: Point } }>(found: T[], w: number, h: number): T | undefined {
  const distance = ({ position: p }: T) => {
    const x = (p.topLeft.x + p.topRight.x + p.bottomRight.x + p.bottomLeft.x) / 4;
    const y = (p.topLeft.y + p.topRight.y + p.bottomRight.y + p.bottomLeft.y) / 4;
    return Math.hypot(x - w / 2, y - h / 2);
  };
  return found.reduce<T | undefined>((best, r) => (!best || distance(r) < distance(best) ? r : best), undefined);
}
