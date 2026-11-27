import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { PageHeader } from "@/components/PageHeader";
import { NotAllowed } from "@/components/auth/NotAllowed";
import { T } from "@/components/i18n/LangProvider";
import { DecideButtons } from "@/components/services/Actions";
import { OfficeChain } from "@/components/services/OfficeChain";
import { AutoRefresh } from "@/components/ui/AutoRefresh";
import { Flash } from "@/components/ui/Flash";
import { requirePageRole } from "@/lib/auth/guard";
import { officeOf, OFFICES } from "@/lib/auth/offices";
import type { InboxItem } from "@/lib/engines/applications";
import { APPLICATION_TYPES } from "@/lib/services/catalog";
import { runTool } from "@/lib/tools/registry";

export const metadata: Metadata = { title: "কর্মকর্তার ইনবক্স" };

const bn = (n: number | string) => String(n).replace(/\d/g, (d) => "০১২৩৪৫৬৭৮৯"[Number(d)]!);

const SLA = {
  green: { cls: "bg-green-50 text-green-900 border-green-300", bn: "সময় আছে", en: "On time" },
  amber: {
    cls: "bg-amber-100 text-amber-900 border-amber-300",
    bn: "সময় শেষ হয়ে আসছে",
    en: "Due soon",
  },
  red: { cls: "bg-red-50 text-red-900 border-red-300", bn: "সময় পেরিয়েছে", en: "Overdue" },
} as const;

// Officer inbox: paid applications waiting for a decision, most urgent first.
export default function InboxPage() {
  return (
    <>
      <PageHeader
        titleBn="কর্মকর্তার ইনবক্স"
        titleEn="Officer inbox"
        subtitleBn="ফি পরিশোধিত আবেদন — সময়সীমা অনুযায়ী সাজানো। মঞ্জুর করলে স্বাক্ষরিত কপি সাথে সাথে ইস্যু হয়।"
        subtitleEn="Paid applications, ordered by deadline. Approving issues the signed copy at once."
      />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6">
        <Suspense fallback={<p className="text-ink-soft">লোড হচ্ছে… Loading…</p>}>
          <Content />
        </Suspense>
      </main>
    </>
  );
}

async function Content() {
  await connection();
  const { user, ok } = await requirePageRole("officer", "/inbox");
  if (!ok) return <NotAllowed need="officer" />;
  const items = (await runTool("application_inbox", {}, { user })) as InboxItem[];
  const office = officeOf(user);
  const live = (
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
      <AutoRefresh seconds={15} />
    </div>
  );
  const banner = office ? (
    <p className="mb-4 rounded-xl border-2 border-brand bg-brand-soft p-3" data-testid="my-office">
      <T
        bn={`আপনার অফিস: ${OFFICES[office].bn} — নামজারির ধাপ ${bn(OFFICES[office].step)}/৩। ${OFFICES[office].checks_bn}`}
        en={`Your office: ${OFFICES[office].en} — mutation step ${OFFICES[office].step}/3. ${OFFICES[office].checks_en}`}
      />
    </p>
  ) : null;
  if (items.length === 0) {
    return (
      <>
        <Flash />
        {live}
        {banner}
        <p className="rounded-xl border border-line bg-card p-4" data-testid="inbox-empty">
          <T bn="এখন কোনো আবেদন অপেক্ষায় নেই।" en="No applications are waiting right now." />
        </p>
      </>
    );
  }
  return (
    <>
      <Flash />
      {live}
      {banner}
      <ul className="space-y-3" data-testid="inbox">
        {items.map((a) => {
          const def = APPLICATION_TYPES[a.type as keyof typeof APPLICATION_TYPES];
          const sla = SLA[a.sla];
          return (
            <li
              key={a.app_no}
              data-app={a.app_no}
              className="rounded-2xl border border-line bg-card p-4 shadow-sm"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-semibold">
                  <Link
                    href={`/my/applications/${a.app_no}`}
                    className="underline-offset-4 hover:underline"
                    lang="en"
                  >
                    {a.app_no}
                  </Link>{" "}
                  · <T bn={def?.bn ?? a.type} en={def?.en ?? a.type} />
                </p>
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-sm font-semibold ${sla.cls}`}
                  data-sla={a.sla}
                >
                  <T
                    bn={`${sla.bn}${a.days_left != null ? ` · ${bn(Math.abs(a.days_left))} দিন${a.days_left < 0 ? " আগে" : " বাকি"}` : ""}`}
                    en={`${sla.en}${a.days_left != null ? ` · ${Math.abs(a.days_left)} day(s) ${a.days_left < 0 ? "late" : "left"}` : ""}`}
                  />
                </span>
              </div>
              <div className="mt-1 flex flex-wrap gap-1.5">
                {a.urgent ? (
                  <span
                    className="rounded-full bg-verdict-red px-2 py-0.5 text-xs font-semibold text-white"
                    data-testid="urgent"
                  >
                    <T bn="জরুরি" en="Urgent" />
                  </span>
                ) : null}
                {a.status === "hearing" ? (
                  <span className="rounded-full bg-blue-100 px-2 py-0.5 text-xs font-semibold text-blue-900">
                    <T bn={`শুনানি ${bn(a.hearing_on ?? "")}`} en={`Hearing ${a.hearing_on}`} />
                  </span>
                ) : null}
              </div>
              <p className="mt-1 text-sm">
                <T bn={a.summary_bn} en={a.summary_en} />
              </p>
              {a.text ? (
                <blockquote className="mt-1 border-l-4 border-line pl-2 text-sm italic">
                  “{a.text}”
                </blockquote>
              ) : null}{" "}
              {/* prettier-ignore */}
              <p className="mt-1 text-sm text-ink-soft">
              <T
                bn={`আবেদনকারী: ${a.applicant_bn}${a.fee_taka ? ` · ফি ৳${bn(a.fee_taka)} (রসিদ ${a.paid_ref ?? "—"})` : ""}`}
                en={`Applicant: ${a.applicant_bn}${a.fee_taka ? ` · fee Tk ${a.fee_taka} (receipt ${a.paid_ref ?? "—"})` : ""}`}
              />
            </p>
              {a.type === "mutation" ? (
                <div className="mt-3">
                  <OfficeChain approvals={a.approvals} />
                </div>
              ) : null}
              <div className="mt-3">
                <DecideButtons
                  appNo={a.app_no}
                  type={a.type}
                  canHear={a.can_hear}
                  stage={a.stage}
                  evidence={a.evidence}
                />
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}
