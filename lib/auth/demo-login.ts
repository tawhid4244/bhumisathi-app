import { randomBytes } from "node:crypto";
import { getSql } from "../sql";
import { DEMO_USERS, JUDGE_ADMIN_EMAIL } from "./demo-accounts";
import { hashPassword } from "./password";
import type { SessionUser } from "./roles";
import { openSession } from "./session";

// One-click demo access for judges (guide §10.7: login-blocked submissions lose points).
// Only these synthetic .test accounts can be entered this way; real accounts never can.

export const DEMO_PERSONAS = {
  citizen: { email: "citizen@demo.bhumisathi.test", next: "/my-land" },
  buyer: { email: "citizen2@demo.bhumisathi.test", next: "/services/apply/mutation" },
  "sub-registrar": { email: "officer@demo.bhumisathi.test", next: "/registry" },
  "union-land": { email: "unionland@demo.bhumisathi.test", next: "/inbox" },
  "ac-land": { email: "acland@demo.bhumisathi.test", next: "/inbox" },
  admin: { email: JUDGE_ADMIN_EMAIL, next: "/admin" },
} as const;

export type Persona = keyof typeof DEMO_PERSONAS;
export const isPersona = (s: string): s is Persona => Object.hasOwn(DEMO_PERSONAS, s);

/**
 * Open a session for a demo persona. The account is created on first use (synthetic data only)
 * with a random password nobody knows, so this works on a fresh database without a setup step.
 */
export async function demoLogin(who: Persona): Promise<{ token: string; next: string }> {
  const { email, next } = DEMO_PERSONAS[who];
  const user = await ensureDemoAccount(email);
  return { token: await openSession(user.id), next };
}

/**
 * The demo account with this email (one of DEMO_USERS), created on first use with a random
 * password nobody knows, so the demo works on a fresh database without a setup step.
 */
export async function ensureDemoAccount(email: string): Promise<SessionUser> {
  const spec = DEMO_USERS.find((d) => d.email === email);
  if (!spec) throw new Error(`Not a demo account: ${email}`);
  const sql = getSql();
  // Existing account: keep its name, role and land link in step with the list (no re-hash).
  let [u] = await sql<SessionUser[]>`
    update users set name_bn = ${spec.name_bn}, role = ${spec.role}, owner_id = ${spec.owner_id ?? null}
    where email = ${email} returning id, email, name_bn, role, owner_id`;
  if (!u) {
    const hash = await hashPassword(randomBytes(24).toString("base64url"));
    [u] = await sql<SessionUser[]>`
      insert into users (email, name_bn, role, password_hash, owner_id)
      values (${email}, ${spec.name_bn}, ${spec.role}, ${hash}, ${spec.owner_id ?? null})
      on conflict (email) do update set email = excluded.email
      returning id, email, name_bn, role, owner_id`;
  }
  return u!;
}
