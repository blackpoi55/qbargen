"use client";

import { Check, Copy, Download, ExternalLink } from "lucide-react";
import Link from "next/link";
import { useRef, useState, type ReactNode } from "react";
import { Button, buttonClass, More, Notice, Panel, Segmented, toast } from "@/components/ui";
import { encode } from "@/lib/barcode";
import { promptInstall, useInstall } from "@/lib/install";
import type { Device } from "@/lib/platform";
import { STORE_KEY } from "@/lib/store";
import { BROWSER_LABEL, GUIDES, OS_LABEL, type GuideBrowser, type GuideOs, type Step } from "./guides";
import { AppIcon, Bar, Confirm, MenuList } from "./mock";

const isGuideBrowser = (os: GuideOs, b: string): b is GuideBrowser => b in GUIDES[os];
const firstBrowser = (os: GuideOs) => Object.keys(GUIDES[os])[0] as GuideBrowser;

export function InstallPage() {
  const { device, canPrompt, standalone, justInstalled, offlineReady } = useInstall();
  const [picked, setPicked] = useState<{ os?: GuideOs; browser?: GuideBrowser }>({});
  const steps = useRef<HTMLElement>(null);

  const myOs: GuideOs = !device || device.os === "other" ? "windows" : device.os;
  const os = picked.os ?? myOs;
  const mine = device && device.os === os ? device.browser : undefined;
  const browser = picked.browser ?? (mine && isGuideBrowser(os, mine) ? mine : firstBrowser(os));
  const list = GUIDES[os][browser] ?? [];
  const browsers = Object.keys(GUIDES[os]) as GuideBrowser[];

  // แอปที่เพิ่มผ่าน Safari มีที่เก็บข้อมูลของตัวเอง ไม่ใช้ร่วมกับเบราว์เซอร์
  const ownStorage = device?.os === "ios" || (device?.os === "mac" && device.browser === "safari");

  async function install() {
    const result = await promptInstall();
    if (result === "unavailable") steps.current?.scrollIntoView({ behavior: "smooth" });
    if (result === "dismissed") toast("ยังไม่ได้ติดตั้ง ทำตามขั้นตอนด้านล่างเมื่อพร้อม");
  }

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <Panel>
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          <AppIcon size={88} className="shrink-0" />
          <div className="min-w-0 flex-1">
            <h1 className="text-2xl font-semibold">ติดตั้ง QBarGen เป็นแอป</h1>
            <p className="text-mute mt-1 max-w-prose">
              เปิดจากไอคอนได้ทันทีโดยไม่ต้องพิมพ์ที่อยู่เว็บ และทำป้ายยา ออก PDF หรือสแกนได้แม้ไม่มีเน็ต ติดตั้งฟรี ไม่ต้องผ่าน App Store หรือ Play Store
            </p>
          </div>
          {!standalone && !justInstalled && (
            <Button variant="primary" className="min-h-12 px-5! text-base!" disabled={!device} onClick={install}>
              <Download className="size-5" /> {!device || canPrompt ? "ติดตั้งแอป" : "ดูวิธีติดตั้ง"}
            </Button>
          )}
        </div>
        <div className="mt-4 space-y-2 empty:hidden">
          {standalone && <Notice tone="good">เครื่องนี้ติดตั้งแล้ว และคุณกำลังใช้แบบแอปอยู่</Notice>}
          {!standalone && justInstalled && <Notice tone="good">ติดตั้งเสร็จแล้ว เปิด QBarGen จากไอคอนในเครื่องได้เลย</Notice>}
          {device && !standalone && !justInstalled && !canPrompt && <WhyNoButton device={device} />}
          {ownStorage && !standalone && savedItems() > 0 && (
            <Notice tone="warn" action={<Link href="/batch" className={buttonClass("outline")}>ไปบันทึกไฟล์งาน</Link>}>
              มีรายการป้ายอยู่ {savedItems().toLocaleString()} รายการ ซึ่งจะไม่ตามไปในแอป ให้บันทึกไฟล์งานก่อน แล้วค่อยเปิดไฟล์นั้นในแอป
            </Notice>
          )}
          {offlineReady && (standalone || !ownStorage) && (
            <p role="status" className="text-good flex items-center gap-2 text-[0.95rem]">
              <Check aria-hidden className="size-5 shrink-0" /> พร้อมใช้ตอนไม่มีเน็ตแล้ว
            </p>
          )}
        </div>
      </Panel>

      <section ref={steps} aria-labelledby="how" className="border-line bg-panel scroll-mt-20 rounded-lg border p-4 md:p-5">
        <h2 id="how" className="mb-3 text-lg font-semibold">วิธีติดตั้ง</h2>
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2 md:grid-cols-4" role="group" aria-label="เลือกเครื่อง">
            {(Object.keys(OS_LABEL) as GuideOs[]).map((id) => (
              <button
                key={id}
                type="button"
                aria-pressed={os === id}
                onClick={() => setPicked({ os: id })}
                className="border-line hover:bg-canvas aria-pressed:border-brand aria-pressed:bg-brand-soft aria-pressed:text-brand-deep min-h-12 rounded-md border px-3 py-2 aria-pressed:font-semibold"
              >
                {OS_LABEL[id]}
                {device?.os === id && <span className="block text-sm font-normal">เครื่องที่ใช้อยู่</span>}
              </button>
            ))}
          </div>
          {browsers.length > 1 && (
            <Segmented
              label="เบราว์เซอร์"
              value={browser}
              options={browsers.map((id) => ({ id, label: BROWSER_LABEL[id] }))}
              onChange={(b) => setPicked({ os, browser: b })}
            />
          )}
        </div>

        <ol className="mt-5 grid gap-x-5 gap-y-7 md:grid-cols-[repeat(auto-fit,minmax(15rem,1fr))]">
          {list.map((s, i) => (
            <li key={s.title}>
              <Mock step={s} />
              <h3 className="mt-3 font-semibold">{i + 1}. {s.title}</h3>
              <p className="text-mute mt-1 text-[0.95rem]">{s.text}</p>
            </li>
          ))}
        </ol>

        {device && (os === "android" || os === "ios") && (device.os === "windows" || device.os === "mac" || device.os === "other") && <PhoneQr os={os} />}
      </section>

      <Panel title="ติดปัญหา">
        <More title="รายการป้ายที่ทำไว้หายไปหลังติดตั้ง">
          <p>
            แอปที่ติดตั้งผ่าน Safari (iPhone, iPad และ Mac) เก็บข้อมูลแยกจากในเบราว์เซอร์ ก่อนติดตั้งให้กด &quot;บันทึกไฟล์งาน&quot; ในหน้าสร้างหลายชุด แล้วกด &quot;เปิดไฟล์งาน&quot; ในแอป
            ส่วน Chrome และ Edge บนคอมและ Android ใช้ข้อมูลชุดเดียวกัน ไม่ต้องย้าย
          </p>
        </More>
        <More title="กดแล้วไม่มีหน้าต่างติดตั้ง หรือหาเมนูไม่เจอ">
          <ul className="list-disc space-y-1 pl-5">
            <li>อาจติดตั้งไว้แล้ว ลองหาไอคอน QBarGen ในเครื่อง</li>
            <li>โหมดไม่ระบุตัวตนติดตั้งไม่ได้ ให้เปิดในหน้าต่างปกติ</li>
            <li>ถ้าเปิดลิงก์จาก LINE หรือ Facebook ให้เปิดใน Chrome หรือ Safari ก่อน</li>
            <li>เครื่องของหน่วยงานอาจปิดการติดตั้งไว้ ให้ถามผู้ดูแลระบบ</li>
          </ul>
        </More>
        <More title="อัปเดตแอปอย่างไร">
          <p>ไม่ต้องทำอะไร เปิดแอปตอนมีเน็ตจะได้รุ่นล่าสุดเอง</p>
        </More>
        <More title="ถอนการติดตั้ง">
          <p>
            มือถือ: กดไอคอนค้างแล้วเลือกลบหรือถอนการติดตั้ง คอมที่ติดตั้งผ่าน Chrome หรือ Edge: เปิดแอป กดจุดสามจุดด้านบน แล้วเลือกถอนการติดตั้ง
            Mac ที่ติดตั้งผ่าน Safari: ลบ QBarGen ในโฟลเดอร์แอปพลิเคชัน ถ้ายังต้องใช้รายการป้าย ให้บันทึกไฟล์งานก่อน
          </p>
        </More>
      </Panel>
    </div>
  );
}

function savedItems(): number {
  try {
    return JSON.parse(localStorage.getItem(STORE_KEY) ?? "").state.items.length;
  } catch {
    return 0;
  }
}

function Mock({ step: { mock } }: { step: Step }) {
  if (mock.t === "bar") return <Bar host="qbargen.vercel.app" icon={mock.icon} inside={mock.inside} />;
  if (mock.t === "menu") return <MenuList label={mock.label} plus={mock.plus} />;
  return <Confirm label={mock.label} />;
}

/** บอกเหตุผลเมื่อเบราว์เซอร์นี้ไม่ให้เว็บเปิดหน้าต่างติดตั้งเอง */
function WhyNoButton({ device: { os, browser } }: { device: Device }) {
  const better = os === "ios" ? "Safari" : "Chrome";
  let text: ReactNode = "เบราว์เซอร์ยังไม่เปิดให้ติดตั้งด้วยปุ่ม ถ้ายังไม่ได้ติดตั้ง ให้ทำตามขั้นตอนด้านล่าง";
  let action: ReactNode;
  if (browser === "line" || browser === "inapp") {
    text = `คุณเปิดจากในแอป${browser === "line" ? " LINE" : "อื่น"} ซึ่งติดตั้งไม่ได้ ให้เปิดใน ${better} ก่อน`;
    action = browser === "line"
      ? <a href="/install?openExternalBrowser=1" className={buttonClass("outline")}><ExternalLink className="size-5" /> เปิดในเบราว์เซอร์</a>
      : <CopyLink />;
  } else if (browser === "firefox" && os !== "ios") {
    text = `Firefox ยังไม่รองรับปุ่มติดตั้ง ให้เปิดหน้านี้ใน ${better}${os === "windows" ? " หรือ Edge" : ""}`;
    action = <CopyLink />;
  } else if (os === "ios" || browser === "safari") {
    text = `${os === "ios" ? "iPhone และ iPad" : "Safari"} ไม่อนุญาตให้เว็บติดตั้งผ่านปุ่ม ต้องเพิ่มเองตามขั้นตอนด้านล่าง ใช้เวลาไม่ถึงนาที`;
  }
  return <Notice tone="warn" action={action}>{text}</Notice>;
}

function CopyLink() {
  return (
    <Button
      onClick={() =>
        navigator.clipboard.writeText(location.href).then(
          () => toast("คัดลอกลิงก์แล้ว นำไปวางในเบราว์เซอร์"),
          () => toast("คัดลอกไม่ได้ ให้คัดลอกจากช่องที่อยู่เว็บแทน", true),
        )
      }
    >
      <Copy className="size-5" /> คัดลอกลิงก์
    </Button>
  );
}

/** ดูวิธีของมือถือบนคอม: สแกนเพื่อเปิดหน้านี้บนมือถือ */
function PhoneQr({ os }: { os: "android" | "ios" }) {
  const url = `${location.origin}/install`;
  const r = encode("qrcode", url);
  if (!r.ok) return null;
  const { code } = r;
  const size = code.w + code.quiet * 2;
  return (
    <div className="border-line mt-6 flex items-center gap-4 border-t pt-5">
      <svg role="img" aria-label={`QR Code ไปที่ ${url}`} viewBox={`${-code.quiet} ${-code.quiet} ${size} ${size}`} className="border-line size-32 shrink-0 rounded-md border bg-white" shapeRendering="crispEdges">
        <path d={code.rects.map(([x, y, w, h]) => `M${x} ${y}h${w}v${h}h${-w}z`).join("")} />
      </svg>
      <div>
        <p className="font-semibold">เปิดหน้านี้บน{os === "ios" ? " iPhone หรือ iPad" : "มือถือ Android"}</p>
        <p className="text-mute mt-1 text-[0.95rem]">ใช้กล้องมือถือสแกน แล้วกดติดตั้งบนเครื่องนั้นได้เลย</p>
      </div>
    </div>
  );
}
