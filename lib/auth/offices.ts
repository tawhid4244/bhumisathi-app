import type { SessionUser } from "./roles";

// The three offices that must all approve before land ownership changes (mutation / namjari).
// In order: the Sub-Registrar confirms the deed, the Union Land Office checks the field and the
// land tax, the AC Land holds the hearing and gives the final order. Nobody can skip a step,
// and each step is visible to the citizen — there is nothing left for a middleman (dalal) to sell.

export type Office = "sub_registrar" | "union_land" | "ac_land";

export const MUTATION_CHAIN: readonly Office[] = ["sub_registrar", "union_land", "ac_land"];

export const OFFICES: Record<Office, { step: number; bn: string; en: string; checks_bn: string; checks_en: string }> = {
  sub_registrar: { step: 1, bn: "সাব-রেজিস্ট্রার অফিস", en: "Sub-Registrar office",
    checks_bn: "দলিলটি আসল, নিবন্ধিত এবং শেয়ার লেজারের সাথে মেলে।",
    checks_en: "The deed is genuine, registered and matches the share ledger." },
  union_land: { step: 2, bn: "ইউনিয়ন ভূমি অফিস", en: "Union Land Office",
    checks_bn: "মাঠে দখল যাচাই হয়েছে এবং বিক্রেতার ভূমি উন্নয়ন কর পরিশোধিত।",
    checks_en: "Possession checked in the field and the seller's land tax is paid." },
  ac_land: { step: 3, bn: "সহকারী কমিশনার (ভূমি) অফিস", en: "AC Land office",
    checks_bn: "শুনানি শেষে নামজারির চূড়ান্ত আদেশ।",
    checks_en: "Final mutation order after the hearing." },
}; // prettier-ignore

// shortcut: office comes from the demo account's email; add users.office (migration) for real staff.
const BY_EMAIL: Record<string, Office> = {
  "officer@demo.bhumisathi.test": "sub_registrar",
  "unionland@demo.bhumisathi.test": "union_land",
  "acland@demo.bhumisathi.test": "ac_land",
};

/** The officer's office, or null for an officer/admin not tied to one office (may act for any). */
export function officeOf(user: Pick<SessionUser, "email" | "role">): Office | null {
  return user.role === "officer" ? (BY_EMAIL[user.email] ?? null) : null;
}

export function canActAs(user: Pick<SessionUser, "email" | "role">, office: Office): boolean {
  if (user.role !== "officer" && user.role !== "admin") return false;
  const mine = officeOf(user);
  return mine === null || mine === office;
}

export interface OfficeApproval {
  office: Office;
  at: string;
  by_bn: string;
  note: string | null;
}

/** The office whose turn it is, from the approvals so far (null once all three approved). */
export function nextOffice(approvals: OfficeApproval[] | undefined): Office | null {
  const done = new Set((approvals ?? []).map((a) => a.office));
  return MUTATION_CHAIN.find((o) => !done.has(o)) ?? null;
}
