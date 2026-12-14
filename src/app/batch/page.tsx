import type { Metadata } from "next";
import { Ready } from "@/components/ready";
import { BatchPage } from "./batch-page";

export const metadata: Metadata = { title: "สร้างหลายชุด" };

export default function Page() {
  return (
    <Ready>
      <BatchPage />
    </Ready>
  );
}
