import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { JUDGE_ADMIN_EMAIL } from "@/lib/auth/demo-accounts";
import { demoLogin, isPersona } from "@/lib/auth/demo-login";
import { userFromToken } from "@/lib/auth/session";
import { auditReport } from "@/lib/engines/audit-report";
import { runTool } from "@/lib/tools/registry";
import { closeSql, getSql } from "@/lib/sql";
import { seed } from "@/scripts/seed";

const sql = getSql();
beforeAll(() => seed(sql));
afterAll(() => closeSql());

describe("one-click demo access", () => {
  it("only known personas are accepted", () => {
    expect(isPersona("citizen")).toBe(true);
    expect(isPersona("ac-land")).toBe(true);
    expect(isPersona("root")).toBe(false);
    expect(isPersona("__proto__")).toBe(false);
  });

  it("creates the account on first use and opens a session for it", async () => {
    // the judges' admin is the only persona no e2e test signs in to with a password
    await sql`delete from users where email = ${JUDGE_ADMIN_EMAIL}`;
    const { token, next } = await demoLogin("admin");
    expect(next).toBe("/admin");
    const u = await userFromToken(token);
    expect(u).toMatchObject({ email: JUDGE_ADMIN_EMAIL, role: "admin" });
    // second time: same account, new session
    const again = await userFromToken((await demoLogin("admin")).token);
    expect(again!.id).toBe(u!.id);
  });

  it("the judges' admin can look around but not switch /docs off", async () => {
    const judge = (await userFromToken((await demoLogin("admin")).token))!;
    expect(judge.email).toBe(JUDGE_ADMIN_EMAIL);
    expect(judge.role).toBe("admin");
    const input = { visible: false, starts_at: null, ends_at: null };
    await expect(runTool("docs_settings_update", input, { user: judge })).rejects.toMatchObject({
      name: "AccessDeniedError",
    });
    // read tools still work for the judge
    await expect(runTool("audit_status", {}, { user: judge })).resolves.toBeTruthy();
  });
});

describe("audit report", () => {
  it("passes every live check on the seeded database", async () => {
    const checks = await auditReport();
    const failed = checks.filter((c) => c.status === "fail");
    expect(failed).toEqual([]);
    expect(checks.find((c) => c.title.startsWith("All land records"))!.evidence).toMatch(/0 not marked synthetic/); // prettier-ignore
  });
});
