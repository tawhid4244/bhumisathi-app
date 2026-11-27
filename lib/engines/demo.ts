import { nextOffice, OFFICES, type OfficeApproval } from "../auth/offices";
import { getSql } from "../sql";

/** Where a mutation application stands, in words (null when nobody has applied yet). */
function stepOf(status: string | null, approvals: OfficeApproval[] | null) {
  if (!status) return { step_bn: "নাগরিকের আবেদনের অপেক্ষায়", step_en: "waiting for the buyer to apply" }; // prettier-ignore
  if (status === "payment_due") return { step_bn: "আবেদন ফি বাকি", step_en: "application fee due" };
  if (status === "final_payment_due") return { step_bn: "আদেশ হয়েছে — ডিসিআর ফি বাকি", step_en: "ordered — DCR fee due" }; // prettier-ignore
  if (status === "completed")
    return { step_bn: "সম্পন্ন — নতুন খতিয়ান", step_en: "done — new khatian" };
  if (status === "rejected" || status === "cancelled") return { step_bn: "নামঞ্জুর/বাতিল", step_en: "rejected/cancelled" }; // prettier-ignore
  const o = OFFICES[nextOffice(approvals ?? []) ?? "ac_land"];
  const n = "০১২৩৪৫৬৭৮৯"[o.step]!;
  return { step_bn: `ধাপ ${n}/৩ — ${o.bn}${status === "hearing" ? " (শুনানি)" : ""}`, step_en: `step ${o.step}/3 — ${o.en}${status === "hearing" ? " (hearing)" : ""}` }; // prettier-ignore
}

// Read-only helpers for the sub-registry demo screen: people to pick from and the live activity
// (mock SMS outbox, mutation cases, ledger events).

export interface Person {
  id: number;
  kind: "person" | "bank";
  name_bn: string;
  name_en: string;
}

export async function listPeople(): Promise<Person[]> {
  const sql = getSql();
  return sql<Person[]>`
    select id, kind, name_bn, name_en from owners
    where kind in ('person', 'bank') and not is_deceased
    order by case kind when 'person' then 0 else 1 end, id`;
}

export interface Activity {
  sms: {
    id: number;
    name_bn: string;
    name_en: string;
    phone: string;
    body_bn: string;
    at: string;
  }[];
  mutations: {
    case_no: string;
    dag_no: number;
    mouza_bn: string;
    mouza_en: string;
    from_bn: string;
    from_en: string;
    to_bn: string;
    to_en: string;
    area_dec: number;
    status: string;
    deadline_on: string;
    /** The citizen's application for this case (one number everywhere) and where it is now. */
    app_no: string | null;
    step_bn: string | null;
    step_en: string | null;
  }[];
  events: {
    id: number;
    event_type: string;
    status: string;
    dag_no: number;
    area_dec: number;
    ref: string | null;
    at: string;
  }[];
}

export async function recentActivity(): Promise<Activity> {
  const sql = getSql();
  const [sms, mutations, events] = await Promise.all([
    sql<Activity["sms"]>`
      select s.id::int, o.name_bn, o.name_en, s.phone, s.body_bn,
             to_char(s.created_at at time zone 'Asia/Dhaka', 'HH24:MI:SS') as at
      from sms_log s join owners o on o.id = s.owner_id
      order by s.id desc limit 20`,
    sql<
      (Omit<Activity["mutations"][number], "step_bn" | "step_en"> & {
        app_status: string | null;
        approvals: OfficeApproval[] | null;
      })[]
    >`
      select m.case_no, a.app_no, a.status as app_status, a.details->'approvals' as approvals, d.dag_no, mz.name_bn as mouza_bn, mz.name_en as mouza_en, f.name_bn as from_bn, f.name_en as from_en,
             t.name_bn as to_bn, t.name_en as to_en,
             m.area_dec::float8 as area_dec, m.status, to_char(m.deadline_on, 'YYYY-MM-DD') as deadline_on
      from mutation_cases m
      left join lateral (select app_no, status, details from applications
                         where type = 'mutation' and details->>'case_no' = m.case_no
                         order by id desc limit 1) a on true
      join dags d on d.id = m.dag_id join mouzas mz on mz.id = d.mouza_id
      join owners f on f.id = m.from_owner_id join owners t on t.id = m.to_owner_id
      order by m.id desc limit 10`,
    sql<Activity["events"]>`
      select e.id::int, e.event_type, e.status, d.dag_no, e.area_dec::float8 as area_dec, e.ref,
             to_char(e.created_at at time zone 'Asia/Dhaka', 'HH24:MI:SS') as at
      from ledger_events e join dags d on d.id = e.dag_id
      order by e.id desc limit 10`,
  ]);
  return { sms, mutations: mutations.map(({ app_status, approvals, ...m }) => ({ ...m, ...stepOf(app_status, approvals) })), events }; // prettier-ignore
}
