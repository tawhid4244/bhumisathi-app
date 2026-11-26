import { randomBytes } from "node:crypto";
import { getSql } from "../sql";
import { DEMO_USERS, JUDGE_ADMIN_EMAIL } from "./demo-accounts";
import { hashPassword } from "./password";
import { openSession } from "./session";

// One-click demo access for judges (guide §10.7: login-blocked submissions lose points).
// Only these synthetic .test accounts can be entered this way; real accounts never can.

export const DEMO_PERSONAS = {
  citizen: { email: "citizen@demo.bhumisathi.test", next: "/my-land" },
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
  const sql = getSql();
  let [u] = await sql<{ id: string }[]>`select id from users where email = ${email}`;
  if (!u) {
    const spec = DEMO_USERS.find((d) => d.email === email)!;
    const hash = await hashPassword(randomBytes(24).toString("base64url"));
    [u] = await sql<{ id: string }[]>`
      insert into users (email, name_bn, role, password_hash, owner_id)
      values (${email}, ${spec.name_bn}, ${spec.role}, ${hash}, ${spec.owner_id ?? null})
      on conflict (email) do update set email = excluded.email
      returning id`;
  }
  return { token: await openSession(u!.id), next };
}
