import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { PageHeader } from "@/components/PageHeader";
import { auditReport } from "@/lib/engines/audit-report";

export const metadata: Metadata = {
  title: "Audit report",
  description: "One-click audit: security, privacy, governance, responsible AI, data sovereignty.",
};

export default function AuditPage() {
  return (
    <>
      <PageHeader
        titleBn="অডিট রিপোর্ট — এক ক্লিকে"
        titleEn="Audit report — one click"
        subtitleBn="নিরাপত্তা, গোপনীয়তা, গভর্ন্যান্স, দায়িত্বশীল এআই ও ডেটা সার্বভৌমত্ব — লাইভ যাচাইসহ।"
        subtitleEn="Security, privacy, governance, responsible AI and data sovereignty — with live checks."
      />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6">
        <Suspense fallback={<p className="text-ink-soft">যাচাই চলছে… Checking…</p>}>
          <Report />
        </Suspense>
      </main>
    </>
  );
}

const BADGE = {
  pass: "bg-verdict-green/15 text-verdict-green border-verdict-green/40",
  fail: "bg-verdict-red/15 text-verdict-red border-verdict-red/40",
  info: "bg-brand-soft text-brand-deep border-line",
} as const;
const LABEL = { pass: "PASS", fail: "FAIL", info: "INFO" } as const;

async function Report() {
  await connection();
  const checks = await auditReport();
  const pass = checks.filter((c) => c.status === "pass").length;
  const fail = checks.filter((c) => c.status === "fail").length;
  return (
    <div className="space-y-4">
      <p role="status" className="rounded-2xl border border-line bg-card p-4 text-lg font-semibold">
        {pass} passed · {fail} failed · {checks.length - pass - fail} for information —{" "}
        <span className="text-ink-soft">
          run at {new Date().toISOString().slice(0, 16).replace("T", " ")} UTC
        </span>
      </p>
      <ul className="space-y-3">
        {checks.map((c) => (
          <li key={c.title} className="rounded-2xl border border-line bg-card p-4 shadow-sm">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`rounded-full border px-2 py-0.5 text-xs font-bold ${BADGE[c.status]}`}
              >
                {LABEL[c.status]}
              </span>
              <span className="text-xs font-semibold uppercase tracking-wide text-accent">
                {c.area}
              </span>
            </div>
            <h2 className="mt-1 font-bold">{c.title}</h2>
            <p className="text-sm text-ink-soft">{c.evidence}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
