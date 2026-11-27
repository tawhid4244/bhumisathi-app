import type { Metadata } from "next";
import { PageHeader } from "@/components/PageHeader";
import { Bi, T } from "@/components/i18n/LangProvider";

export const metadata: Metadata = { title: "ডেমো অ্যাকাউন্ট · One-click demo" };

// One card per role. A click signs in as that synthetic demo account (app/demo/[who]/route.ts).
const CARDS = [
  { who: "citizen", icon: "👨‍🌾", bn: "নাগরিক (জমির মালিক)", en: "Citizen (land holder)",
    dbn: "সাথী এআই-কে বাংলায় বলে জিজ্ঞাসা, নিজের জমি, দলিল পড়া, সিলযুক্ত রিপোর্ট, নামজারির আবেদন ট্র্যাক।",
    den: "Ask Sathi AI in Bangla by voice, my land, deed reader, sealed report, track a mutation." },
  { who: "buyer", icon: "🧑‍🌾", bn: "ক্রেতা (জামাল মিয়া)", en: "Buyer (Jamal Mia)",
    dbn: "দাগ ১৪৫-এর ক্রেতা — নিজের নামে নামজারির আবেদন করুন (দলিল ৫০০১/২০২৬, জাজ মোড বা রেজিস্ট্রি ডেস্কে বিক্রির পরে)।",
    den: "The buyer on dag 145 — apply for the mutation in his name (deed 5001/2026, after the sale in judge mode or the registry desk)." },
  { who: "sub-registrar", icon: "🏛️", bn: "সাব-রেজিস্ট্রার (ধাপ ১)", en: "Sub-Registrar (step 1)",
    dbn: "দলিল নিবন্ধন — একই জমি দ্বিতীয়বার বিক্রির চেষ্টা এখানে আটকে যায়।",
    den: "Registers deeds — a second sale of the same share is blocked here." },
  { who: "union-land", icon: "🌾", bn: "ইউনিয়ন ভূমি অফিস (ধাপ ২)", en: "Union Land Office (step 2)",
    dbn: "মাঠে দখল যাচাই ও ভূমি উন্নয়ন কর পরিশোধ নিশ্চিত করে।",
    den: "Confirms possession in the field and that land tax is paid." },
  { who: "ac-land", icon: "⚖️", bn: "এসি ল্যান্ড (ধাপ ৩)", en: "AC Land (step 3)",
    dbn: "শুনানি শেষে নামজারির চূড়ান্ত আদেশ — তিন অফিসের অনুমোদন ছাড়া মালিকানা বদলায় না।",
    den: "Final mutation order after the hearing — ownership changes only after all three offices approve." },
  { who: "admin", icon: "🛡️", bn: "প্রশাসক (বিচারকদের জন্য)", en: "Admin (for judges)",
    dbn: "অডিট লগ, অফিসের হিসাব, ডেমো রিসেট।", den: "Audit log, office figures, demo reset." },
] as const; // prettier-ignore

export default function DemoPage() {
  return (
    <>
      <PageHeader
        titleBn="এক ক্লিকে ডেমো"
        titleEn="One-click demo accounts"
        subtitleBn="পাসওয়ার্ড লাগবে না। সব তথ্য কাল্পনিক (সিনথেটিক)।"
        subtitleEn="No password needed. All data is synthetic."
      />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6">
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {CARDS.map((c) => (
            <li key={c.who}>
              <a
                href={`/demo/${c.who}`}
                data-testid={`demo-${c.who}`}
                className="flex h-full min-h-11 flex-col gap-2 rounded-2xl border border-line bg-card p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-brand hover:shadow-md focus-visible:outline-2 focus-visible:outline-brand"
              >
                <span aria-hidden="true" className="text-4xl">
                  {c.icon}
                </span>
                <span className="text-lg font-bold">
                  <Bi bn={c.bn} en={c.en} block />
                </span>
                <span className="text-sm text-ink-soft">
                  <T bn={c.dbn} en={c.den} />
                </span>
                <span className="mt-auto font-semibold text-brand-deep">
                  <T bn="এই অ্যাকাউন্টে ঢুকুন →" en="Enter as this account →" />
                </span>
              </a>
            </li>
          ))}
        </ul>
        <p className="mt-6 text-sm text-ink-soft">
          <T
            bn="অ্যাকাউন্ট না খুলেই দেখতে চাইলে: জাজ মোড (/judge) — ৩ মিনিটের গাইডেড ট্যুর।"
            en="Prefer no account at all? Judge mode (/judge) — a 3-minute guided tour."
          />
        </p>
      </main>
    </>
  );
}
