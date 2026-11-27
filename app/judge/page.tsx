import type { Metadata } from "next";
import { PageHeader } from "@/components/PageHeader";
import { JudgeTour } from "@/components/judge/JudgeTour";

export const metadata: Metadata = { title: "জাজ মোড" };

export default function JudgePage() {
  return (
    <>
      <PageHeader
        titleBn="জাজ মোড — ৩ মিনিটে ভূমিসাথী"
        titleEn="Judge mode: BhumiSathi in about 3 minutes"
        subtitleBn="ডেমো রিসেট হয়ে ছয়টি গল্প পরপর চলবে: দুইবার বিক্রি আটকানো, তিন অফিসে নামজারি (দালাল ছাড়া), দলিল পড়া, সাথী এআই, ওয়ারিশ, সিলযুক্ত রিপোর্ট।"
        subtitleEn="The demo resets and six stories play in a row: double sale blocked, three-office mutation (no middleman), deed reading, Sathi AI, inheritance, sealed report."
      />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-6">
        <JudgeTour />
      </main>
    </>
  );
}
