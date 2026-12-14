import type { Metadata } from "next";
import { InstallPage } from "./install-page";

export const metadata: Metadata = {
  title: "ติดตั้งแอป",
  description: "วิธีติดตั้ง QBarGen เป็นแอปบน Android, iPhone, iPad, Mac และ Windows",
};

export default function Page() {
  return <InstallPage />;
}
