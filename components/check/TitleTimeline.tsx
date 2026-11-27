"use client";

import Link from "next/link";
import { useState } from "react";
import type { JomiReport } from "@/lib/engines/jomi-check";
import type { TitleGraph } from "@/lib/engines/title-graph";
import { useLang, useNum } from "../i18n/LangProvider";

// The plot's history as a tappable timeline: one station per survey (CS 1915 → … → BS) and
// "today", the people on each record, then every deed, baina, mortgage and court case on the
// plot — each with the law section that governs it (from the knowledge graph, title_graph).
// A law chip opens Sathi with a question about that law.

const SURVEY = { CS: ["সিএস", "CS"], SA: ["এসএ", "SA"], RS: ["আরএস", "RS"], BS: ["বিএস", "BS"] } as const; // prettier-ignore
const EVENT_ICON = { deed: "📜", baina: "🤝", lien: "🏦", case: "⚖️" } as const;

export function TitleTimeline({ report, graph }: { report: JomiReport; graph: TitleGraph }) {
  const { t, lang } = useLang();
  const num = useNum();
  const stations = report.chain.length + 1; // + today
  const [at, setAt] = useState(stations - 1);
  const en = lang === "en";
  const name = (o: { name_bn: string; name_en?: string }) => (en && o.name_en ? o.name_en : o.name_bn); // prettier-ignore

  const lawsOf = (id: string) =>
    graph.edges
      .filter((e) => e.from === id && e.rel === "governed_by")
      .map((e) => graph.nodes.find((n) => n.id === e.to)!)
      .filter(Boolean);
  const events = graph.nodes.filter((n) => n.type in EVENT_ICON);
  const today = at === stations - 1;
  const c = today ? null : report.chain[at]!;

  return (
    <section aria-labelledby="timeline-title" data-testid="title-timeline">
      <h3 id="timeline-title" className="text-lg font-semibold">
        {t("জমির ইতিহাস — সিএস থেকে আজ", "Title history — CS to today")}
      </h3>
      <p className="text-sm text-ink-soft">
        {t("একটি জরিপে চাপ দিন: কারা মালিক ছিলেন দেখুন।", "Tap a survey to see who held the land.")}
      </p>

      {/* stations */}
      <div className="mt-3 overflow-x-auto pb-2">
        <ol className="relative flex min-w-max items-start gap-2" role="tablist">
          <span aria-hidden="true" className="absolute left-6 right-6 top-6 h-1 rounded bg-line" />
          <span
            aria-hidden="true"
            className="absolute left-6 top-6 h-1 rounded bg-brand transition-all duration-500"
            style={{
              width: `calc(${(at / (stations - 1)) * 100}% - ${(at / (stations - 1)) * 3}rem)`,
            }}
          />
          {[
            ...report.chain.map((s) => ({
              key: s.survey,
              top: SURVEY[s.survey][en ? 1 : 0],
              sub: num(s.year),
            })),
            { key: "today", top: t("আজ", "Today"), sub: t("লেজার", "ledger") },
          ].map(
            // prettier-ignore
            (s, i) => (
              <li key={s.key} role="presentation" className="relative z-10 w-20 text-center">
                <button
                  type="button"
                  role="tab"
                  aria-selected={i === at}
                  onClick={() => setAt(i)}
                  data-station={s.key}
                  className={`mx-auto flex size-12 items-center justify-center rounded-full border-2 text-sm font-bold transition ${i === at ? "scale-110 border-brand bg-brand text-white shadow" : i < at ? "border-brand bg-brand-soft text-brand-deep" : "border-line bg-white text-ink-soft"}`}
                >
                  {s.top}
                </button>
                <span className="mt-1 block text-xs text-ink-soft">{s.sub}</span>
              </li>
            ),
          )}
        </ol>
      </div>

      {/* the selected station */}
      <div
        role="tabpanel"
        className="mt-2 rounded-xl border border-line bg-card p-3 text-sm"
        data-testid="timeline-panel"
      >
        {c ? (
          <>
            <p className="font-semibold">
              {t(
                `${SURVEY[c.survey][0]} জরিপ (${num(c.year)}) · খতিয়ান ${num(c.khatian_no)} · দাগ ${num(c.survey_dag_no)} · ${num(c.area_dec)} শতক`,
                `${c.survey} survey (${c.year}) · khatian ${c.khatian_no} · dag ${c.survey_dag_no} · ${c.area_dec} dec`,
              )}{" "}
              {/* prettier-ignore */}
            </p>
            <ul className="mt-1 space-y-0.5">
              {c.owners.map((o) => (
                <li key={o.name_bn}>
                  👤 {name(o)} — {t(`${num(o.share_dec)} শতক`, `${o.share_dec} dec`)}
                </li>
              ))}
            </ul>
          </>
        ) : (
          <>
            <p className="font-semibold">
              {t("আজকের মালিক (শেয়ার লেজার)", "Today's holders (share ledger)")}
            </p>
            <ul className="mt-1 space-y-0.5">
              {report.holders
                .filter((h) => h.recorded_dec > 0)
                .map((h) => (
                  <li key={h.owner_id}>
                    👤 {name(h)} —{" "}
                    {t(
                      `${num(h.recorded_dec)} শতক, বিক্রয়যোগ্য ${num(h.sellable_dec)}`,
                      `${h.recorded_dec} dec, ${h.sellable_dec} sellable`,
                    )}{" "}
                    {/* prettier-ignore */}
                  </li>
                ))}
            </ul>
          </>
        )}
      </div>

      {/* events on the plot, each with its law */}
      {events.length ? (
        <ul className="mt-3 space-y-2" aria-label={t("দাগের ঘটনা", "Events on this plot")}>
          {events.map((ev) => (
            <li
              key={ev.id}
              className="rounded-xl border border-line bg-white p-3 text-sm"
              data-event={ev.type}
            >
              <p className="font-semibold">
                <span aria-hidden="true">{EVENT_ICON[ev.type as keyof typeof EVENT_ICON]} </span>
                {en ? ev.label_en : ev.label_bn}
              </p>
              <div className="mt-1 flex flex-wrap gap-1.5">
                {lawsOf(ev.id).map((l) => (
                  <Link
                    key={l.id}
                    href={`/chat?q=${encodeURIComponent(t(`এই আইনটি সহজ করে বুঝিয়ে বলুন: ${l.label_bn}`, `Explain this law simply: ${l.label_en}`))}`}
                    className="inline-flex min-h-9 items-center rounded-full bg-brand-soft px-3 text-xs text-brand-deep hover:underline"
                  >
                    ⚖ {en ? l.label_en : l.label_bn}
                  </Link>
                ))}
              </div>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
