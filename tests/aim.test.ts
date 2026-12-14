import { expect, it } from "vitest";
import { aimRegion, nearestToCenter } from "@/lib/aim";

it("วิดีโอแนวตั้งในกล่องเตี้ย: อ่านเฉพาะช่วงกลางที่ตาเห็น", () => {
  const r = aimRegion({ w: 1080, h: 1920 }, { w: 360, h: 400 });
  // กล่องกว้าง 360 แสดงวิดีโอกว้าง 1080 จึง 1 พิกเซลจอ = 3 พิกเซลภาพ
  expect(r.w).toBeCloseTo(1080 * 0.96, -1);
  expect(r.h).toBeCloseTo(400 * 0.66 * 3, -1);
  expect(r.x + r.w / 2).toBeCloseTo(540, -1);
  expect(r.y + r.h / 2).toBeCloseTo(960, -1);
});
it("วิดีโอแนวนอนในกล่องแนวตั้ง: ไม่เกินขอบภาพ", () => {
  const r = aimRegion({ w: 1920, h: 1080 }, { w: 360, h: 400 });
  expect(r.x).toBeGreaterThan(400);
  expect(r.x + r.w).toBeLessThan(1520);
  expect(r.y).toBeGreaterThanOrEqual(0);
});
it("หลายโค้ดในภาพ เลือกอันกลาง", () => {
  const at = (id: string, x: number, y: number) => ({ id, position: { topLeft: { x, y }, topRight: { x: x + 20, y }, bottomRight: { x: x + 20, y: y + 10 }, bottomLeft: { x, y: y + 10 } } });
  expect(nearestToCenter([at("ซ้าย", 0, 50), at("กลาง", 85, 45), at("ขวา", 180, 50)], 200, 100)?.id).toBe("กลาง");
  expect(nearestToCenter([], 200, 100)).toBeUndefined();
});
