import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { PageHeader } from "@/components/PageHeader";
import { AutoRefresh } from "@/components/ui/AutoRefresh";
import { Bi, T } from "@/components/i18n/LangProvider";
import { MUTATION_CHAIN, OFFICES } from "@/lib/auth/offices";
import { districtOverview } from "@/lib/engines/district";

export const metadata: Metadata = {
  title: "জেলা ড্যাশবোর্ড · District dashboard",
  description:
    "The pilot district live: plots, three-office approvals, blocked double sales, complaints, land tax.",
};

const bn = (n: number | string) => String(n).replace(/\d/g, (d) => "০১২৩৪৫৬৭৮৯"[Number(d)]!);

export default function DistrictPage() {
  return (
    <>
      <PageHeader
        titleBn="জেলা ড্যাশবোর্ড — পাইলট"
        titleEn="District dashboard — pilot"
        subtitleBn="মানিকগঞ্জ জেলা, সাটুরিয়া উপজেলা — সব সংখ্যা ডেটাবেস থেকে লাইভ। মৌজা, মানুষ ও রেকর্ড কাল্পনিক।"
        subtitleEn="Manikganj district, Saturia upazila — every number is live from the database. Mouzas, people and records are fictional."
      />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">
        <Suspense fallback={<p className="text-ink-soft">লোড হচ্ছে… Loading…</p>}>
          <Dashboard />
        </Suspense>
      </main>
    </>
  );
}

function Tile({
  bnL,
  enL,
  v,
  tone = "brand",
}: {
  bnL: string;
  enL: string;
  v: number | string;
  tone?: "brand" | "red" | "green" | "amber";
}) {
  const c = { brand: "text-brand-deep", red: "text-verdict-red", green: "text-verdict-green", amber: "text-verdict-amber" }[tone]; // prettier-ignore
  return (
    <div className="rounded-xl bg-brand-soft p-3">
      <p className="text-xs text-ink-soft">
        <T bn={bnL} en={enL} />
      </p>
      <p className={`text-3xl font-bold ${c}`}>
        <T bn={bn(v)} en={String(v)} />
      </p>
    </div>
  );
}

async function Dashboard() {
  await connection();
  const d = await districtOverview();
  const plots = d.mouzas.reduce((s, m) => s + m.dags, 0);
  const holders = d.mouzas.reduce((s, m) => s + m.holders, 0);
  return (
    <div className="space-y-6">
      <AutoRefresh seconds={8} />
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4" aria-label="District totals">
        <Tile bnL="ইউনিয়ন" enL="Unions" v={new Set(d.mouzas.map((m) => m.union_en)).size} />
        <Tile bnL="মৌজা" enL="Mouzas" v={d.mouzas.length} />
        <Tile bnL="দাগ (প্লট)" enL="Plots (dags)" v={plots} />
        <Tile bnL="জমির মালিক" enL="Land holders" v={holders} />
        <Tile bnL="নিবন্ধিত বিক্রয়" enL="Sales registered" v={d.ledger.sales} tone="green" />
        <Tile
          bnL="আটকানো দ্বিতীয় বিক্রি"
          enL="Double sales blocked"
          v={d.ledger.blocked}
          tone="red"
        />
        <Tile bnL="দালাল-অভিযোগ" enL="Broker complaints" v={d.complaints.broker} tone="amber" />
        <Tile bnL="মক এসএমএস পাঠানো" enL="SMS notices (mock)" v={d.sms_sent} />
      </section>

      <section
        className="rounded-2xl border border-line bg-card p-5 shadow-sm"
        aria-labelledby="pipe-h"
      >
        <h2 id="pipe-h" className="text-xl font-bold">
          <Bi bn="নামজারি: তিন অফিসের পাইপলাইন" en="Mutation: the three-office pipeline" />
        </h2>
        <p className="text-sm text-ink-soft">
          <T
            bn="প্রতিটি আবেদন ক্রম অনুযায়ী তিন অফিস পার হয়; কোনো অফিস নিজের পালার আগে কাজ করতে পারে না। নাগরিক প্রতিটি ধাপ অনলাইনে দেখেন — দালালের কিছু বিক্রি করার নেই।"
            en="Every application passes the three offices in order; no office can act before its turn. The citizen sees every step online — there is nothing left for a middleman to sell."
          />
        </p>
        <ol className="mt-4 grid gap-3 sm:grid-cols-3">
          {MUTATION_CHAIN.map((o, i) => {
            const info = OFFICES[o];
            const hours = d.step_hours[o];
            return (
              <li
                key={o}
                className="relative rounded-xl border-2 border-brand bg-white p-4"
                data-office={o}
              >
                <p className="text-sm font-semibold text-accent">
                  <T bn={`ধাপ ${bn(i + 1)}`} en={`Step ${i + 1}`} />
                </p>
                <p className="font-bold">
                  <T bn={info.bn} en={info.en} />
                </p>
                <p className="mt-2 text-3xl font-bold text-brand-deep" data-testid={`waiting-${o}`}>
                  <T bn={bn(d.pipeline[o])} en={String(d.pipeline[o])} />
                </p>
                <p className="text-xs text-ink-soft">
                  <T bn="আবেদন এই অফিসে অপেক্ষায়" en="applications waiting here" />
                </p>
                <p className="mt-2 text-xs">
                  <T
                    bn={hours == null ? "গড় সময়: এখনো তথ্য নেই" : `গড় সময়: ${bn(hours)} ঘণ্টা`}
                    en={hours == null ? "Average time: no data yet" : `Average time: ${hours} h`}
                  />
                </p>
              </li>
            );
          })}
        </ol>
        <p className="mt-3 text-sm">
          <T
            bn={`শুনানিতে: ${bn(d.pipeline.hearing)} · ডিসিআর ফি বাকি: ${bn(d.pipeline.fee_due)} · সম্পন্ন: ${bn(d.pipeline.completed)} · নামঞ্জুর: ${bn(d.pipeline.rejected)}`}
            en={`At hearing: ${d.pipeline.hearing} · DCR fee due: ${d.pipeline.fee_due} · completed: ${d.pipeline.completed} · rejected: ${d.pipeline.rejected}`}
          />
        </p>
      </section>

      <section
        className="rounded-2xl border border-line bg-card p-5 shadow-sm"
        aria-labelledby="mouza-h"
      >
        <h2 id="mouza-h" className="text-xl font-bold">
          <Bi bn="ইউনিয়ন ও মৌজা" en="Unions and mouzas" />
        </h2>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[36rem] text-left text-sm">
            <thead>
              <tr className="border-b border-line">
                {[
                  ["ইউনিয়ন", "Union"],
                  ["মৌজা", "Mouza"],
                  ["দাগ", "Plots"],
                  ["মালিক", "Holders"],
                  ["কর বকেয়া", "Tax arrears"],
                  ["মামলা", "Court cases"],
                ].map(([b, e]) =>
                  // prettier-ignore
                  <th key={e} scope="col" className="py-2 pr-3">
                    <T bn={b!} en={e!} />
                  </th>,
                )}
              </tr>
            </thead>
            <tbody>
              {d.mouzas.map((m) => (
                <tr key={m.code} className="border-b border-line/60" data-mouza={m.code}>
                  <td className="py-2 pr-3">
                    <T bn={m.union_bn} en={m.union_en} />
                  </td>
                  <td className="py-2 pr-3 font-semibold">
                    <Link
                      href={`/check?mouza=${m.name_en.toLowerCase()}`}
                      className="underline-offset-4 hover:underline"
                    >
                      <T bn={m.name_bn} en={m.name_en} />
                    </Link>
                  </td>
                  <td className="py-2 pr-3">
                    <T bn={bn(m.dags)} en={String(m.dags)} />
                  </td>
                  <td className="py-2 pr-3">
                    <T bn={bn(m.holders)} en={String(m.holders)} />
                  </td>
                  <td
                    className={`py-2 pr-3 ${m.tax_arrears ? "font-semibold text-verdict-amber" : ""}`}
                  >
                    <T bn={bn(m.tax_arrears)} en={String(m.tax_arrears)} />
                  </td>
                  <td
                    className={`py-2 pr-3 ${m.court_cases ? "font-semibold text-verdict-red" : ""}`}
                  >
                    <T bn={bn(m.court_cases)} en={String(m.court_cases)} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-line bg-card p-5 shadow-sm">
          <h2 className="text-lg font-bold">
            <Bi bn="ভূমি উন্নয়ন কর" en="Land development tax" />
          </h2>
          <p className="mt-2">
            <T
              bn={`${bn(d.tax.current_fy)} অর্থবছর পর্যন্ত পরিশোধিত: ${bn(d.tax.paid)} / ${bn(d.tax.holdings)} হোল্ডিং · বকেয়া: ${bn(d.tax.arrears)}`}
              en={`Paid through FY ${d.tax.current_fy}: ${d.tax.paid} of ${d.tax.holdings} holdings · in arrears: ${d.tax.arrears}`}
            />
          </p>
          <div className="mt-2 h-3 overflow-hidden rounded-full bg-line" aria-hidden="true">
            <div
              className="h-full bg-verdict-green"
              style={{
                width: `${d.tax.holdings ? Math.round((d.tax.paid / d.tax.holdings) * 100) : 0}%`,
              }}
            />
          </div>
          <p className="mt-2 text-sm">
            <Link href="/land-tax" className="text-brand-deep underline-offset-4 hover:underline">
              <T bn="অনলাইনে কর দিন →" en="Pay land tax online →" />
            </Link>
          </p>
        </div>
        <div className="rounded-2xl border border-line bg-card p-5 shadow-sm">
          <h2 className="text-lg font-bold">
            <Bi bn="অভিযোগ" en="Complaints" />
          </h2>
          <p className="mt-2">
            <T
              bn={`মোট ${bn(d.complaints.total)} · দালাল/ঘুষ ${bn(d.complaints.broker)} · নিষ্পত্তি ${bn(d.complaints.resolved)} · চলমান ${bn(d.complaints.open)}`}
              en={`Total ${d.complaints.total} · broker/bribe ${d.complaints.broker} · resolved ${d.complaints.resolved} · open ${d.complaints.open}`}
            />
          </p>
          <p className="mt-2 text-sm">
            <Link href="/complaints" className="text-brand-deep underline-offset-4 hover:underline">
              <T bn="কেউ টাকা চাইলে অভিযোগ করুন →" en="Asked for money? Report it →" />
            </Link>
          </p>
        </div>
      </section>

      <p className="text-sm text-ink-soft">
        <T
          bn="চেষ্টা করে দেখুন: এক ক্লিকে ডেমো (/demo) থেকে সাব-রেজিস্ট্রার, ইউনিয়ন ভূমি অফিস ও এসি ল্যান্ড হিসেবে একটি নামজারি এগিয়ে নিন — এখানের সংখ্যা সাথে সাথে বদলাবে।"
          en="Try it: from the one-click demo (/demo), move a mutation through the Sub-Registrar, Union Land Office and AC Land — the numbers here change at once."
        />
      </p>
    </div>
  );
}
