import { MUTATION_CHAIN, nextOffice, OFFICES, type OfficeApproval } from "@/lib/auth/offices";
import { T } from "../i18n/LangProvider";

/** The approval's date in Bangladesh (approvals are stored in UTC). */
const dhakaDay = (iso: string) =>
  new Date(iso).toLocaleDateString("en-CA", { timeZone: "Asia/Dhaka" });
const bnNum = (n: number | string) => String(n).replace(/\d/g, (d) => "০১২৩৪৫৬৭৮৯"[Number(d)]!);

/**
 * The three offices a mutation passes through, with who approved and when. Shown to the
 * citizen and the officers alike: every step is public to the applicant, so nobody can sell
 * "speed" or "access" to a step — the dalal has nothing to offer.
 */
export function OfficeChain({
  approvals,
  done = false,
}: {
  approvals: OfficeApproval[];
  /** The whole application is finished (approved and paid). */
  done?: boolean;
}) {
  const current = done ? null : nextOffice(approvals);
  return (
    <ol
      className="grid gap-2 sm:grid-cols-3"
      aria-label="Three-office approval"
      data-testid="office-chain"
    >
      {MUTATION_CHAIN.map((o) => {
        const a = approvals.find((x) => x.office === o);
        const ok = !!a || (done && o === "ac_land");
        const now = o === current;
        const info = OFFICES[o];
        return (
          <li
            key={o}
            data-office={o}
            data-state={ok ? "done" : now ? "now" : "waiting"}
            className={`rounded-xl border-2 p-3 text-sm ${ok ? "border-verdict-green bg-verdict-green/10" : now ? "border-gold bg-gold/10" : "border-line bg-white"}`}
          >
            <p className="font-semibold">
              <span aria-hidden="true">{ok ? "✅" : now ? "⏳" : "○"} </span>
              <T bn={`ধাপ ${bnNum(info.step)}: ${info.bn}`} en={`Step ${info.step}: ${info.en}`} />
            </p>
            <p className="mt-1 text-ink-soft">
              <T bn={info.checks_bn} en={info.checks_en} />
            </p>
            {a ? (
              <p className="mt-1 text-xs">
                <T
                  bn={`অনুমোদন: ${a.by_bn}, ${bnNum(dhakaDay(a.at))}${a.note ? ` — “${a.note}”` : ""}`}
                  en={`Approved by ${a.by_bn}, ${dhakaDay(a.at)}${a.note ? ` — “${a.note}”` : ""}`}
                />
              </p>
            ) : now ? (
              <p className="mt-1 text-xs font-semibold">
                <T bn="এখন এই অফিসে" en="With this office now" />
              </p>
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}
