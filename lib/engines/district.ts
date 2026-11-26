import district from "../../content/district.json";
import { MUTATION_CHAIN, nextOffice, type Office, type OfficeApproval } from "../auth/offices";
import { getSql } from "../sql";
import { fyLabel } from "./land-tax";
import { fiscalYearStart } from "./rules";

// The pilot district at a glance (/district): every number is read live from the database, so a
// judge can change something in the demo (a sale, a mutation step, a complaint) and see it here.

export interface MouzaRow {
  code: string;
  name_bn: string;
  name_en: string;
  union_bn: string;
  union_en: string;
  dags: number;
  holders: number;
  tax_arrears: number;
  court_cases: number;
}

export interface DistrictOverview {
  place: { district_bn: string; district_en: string; upazila_bn: string; upazila_en: string };
  mouzas: MouzaRow[];
  /** Mutations waiting at each of the three offices, and finished ones. */
  pipeline: Record<Office, number> & { hearing: number; fee_due: number; completed: number; rejected: number }; // prettier-ignore
  /** Average hours between consecutive steps, from the approvals' timestamps (null: none yet). */
  step_hours: Record<Office, number | null>;
  ledger: { sales: number; bainas: number; liens: number; blocked: number };
  complaints: { total: number; broker: number; resolved: number; open: number };
  tax: { holdings: number; paid: number; arrears: number; current_fy: string };
  sms_sent: number;
}

export async function districtOverview(today = new Date()): Promise<DistrictOverview> {
  const sql = getSql();
  const fy = fyLabel(fiscalYearStart(today));
  const [mouzas, apps, ledger, complaints, tax, sms] = await Promise.all([
    sql<Omit<MouzaRow, "union_bn" | "union_en">[]>`
      select m.code, m.name_bn, m.name_en,
             (select count(*)::int from dags d where d.mouza_id = m.id) as dags,
             (select count(distinct h.owner_id)::int from bs_holdings h join dags d on d.id = h.dag_id where d.mouza_id = m.id) as holders,
             (select count(*)::int from land_tax t join dags d on d.id = t.dag_id where d.mouza_id = m.id and t.paid_through_fy < ${fy}) as tax_arrears,
             (select count(*)::int from court_cases c join dags d on d.id = c.dag_id where d.mouza_id = m.id and c.status = 'pending') as court_cases
      from mouzas m order by m.jl_no`,
    sql<{ status: string; details: { approvals?: OfficeApproval[] }; submitted_at: Date }[]>`
      select status, details, submitted_at from applications where type = 'mutation'`,
    sql<{ sales: number; bainas: number; liens: number; blocked: number }[]>`
      select count(*) filter (where status = 'accepted' and event_type = 'sale')::int as sales,
             count(*) filter (where status = 'accepted' and event_type = 'baina')::int as bainas,
             count(*) filter (where status = 'accepted' and event_type = 'lien')::int as liens,
             count(*) filter (where status = 'rejected')::int as blocked
      from ledger_events`,
    sql<{ total: number; broker: number; resolved: number; open: number }[]>`
      select count(*)::int as total,
             count(*) filter (where details->>'category' = 'broker')::int as broker,
             count(*) filter (where status = 'completed')::int as resolved,
             count(*) filter (where status in ('in_review', 'hearing'))::int as open
      from applications where type = 'complaint'`,
    sql<{ holdings: number; paid: number }[]>`
      select count(*)::int as holdings, count(*) filter (where paid_through_fy >= ${fy})::int as paid from land_tax`, // prettier-ignore
    sql<{ n: number }[]>`select count(*)::int as n from sms_log`,
  ]);

  const unionOf = (code: string) => district.unions.find((u) => u.mouzas.includes(code));
  const pipeline = { sub_registrar: 0, union_land: 0, ac_land: 0, hearing: 0, fee_due: 0, completed: 0, rejected: 0 }; // prettier-ignore
  const waits: Record<Office, number[]> = { sub_registrar: [], union_land: [], ac_land: [] };
  for (const a of apps) {
    const approvals = a.details.approvals ?? [];
    if (a.status === "in_review") pipeline[nextOffice(approvals) ?? "ac_land"]++;
    else if (a.status === "hearing") pipeline.hearing++;
    else if (a.status === "final_payment_due") pipeline.fee_due++;
    else if (a.status === "completed") pipeline.completed++;
    else if (a.status === "rejected") pipeline.rejected++;
    // time each office took: from the previous step (or submission) to its own approval
    let from = new Date(a.submitted_at).getTime();
    for (const o of MUTATION_CHAIN) {
      const step = approvals.find((x) => x.office === o);
      if (!step) break;
      const at = new Date(step.at).getTime();
      waits[o].push((at - from) / 3_600_000);
      from = at;
    }
  }
  const avg = (xs: number[]) => (xs.length ? Math.round((xs.reduce((s, x) => s + x, 0) / xs.length) * 10) / 10 : null); // prettier-ignore
  const t = tax[0]!;
  return {
    place: { district_bn: district.district_bn, district_en: district.district_en, upazila_bn: district.upazila_bn, upazila_en: district.upazila_en }, // prettier-ignore
    mouzas: mouzas.map((m) => ({ ...m, union_bn: unionOf(m.code)?.bn ?? "—", union_en: unionOf(m.code)?.en ?? "—" })), // prettier-ignore
    pipeline,
    step_hours: { sub_registrar: avg(waits.sub_registrar), union_land: avg(waits.union_land), ac_land: avg(waits.ac_land) }, // prettier-ignore
    ledger: ledger[0]!,
    complaints: complaints[0]!,
    tax: { holdings: t.holdings, paid: t.paid, arrears: t.holdings - t.paid, current_fy: fy },
    sms_sent: sms[0]!.n,
  };
}
