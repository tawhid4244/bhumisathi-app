import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { districtOverview } from "@/lib/engines/district";
import { closeSql, getSql } from "@/lib/sql";
import { seed } from "@/scripts/seed";

const sql = getSql();
beforeAll(() => seed(sql));
afterAll(() => closeSql());

describe("district dashboard", () => {
  it("shows the pilot district from the live database", async () => {
    const d = await districtOverview(new Date("2026-11-27"));
    expect(d.place).toMatchObject({ district_en: "Manikganj", upazila_en: "Saturia" });
    expect(d.mouzas.map((m) => [m.code, m.union_en])).toEqual([
      ["NAY", "Saturia union"],
      ["CHR", "Tilli union"],
      ["SNT", "Dhankora union"],
      ["BLP", "Hargaj union"],
    ]);
    expect(d.mouzas.reduce((s, m) => s + m.dags, 0)).toBe(104);
    // seeded arrears: dag 147 in Nayapara and about one in five district plots
    expect(d.mouzas.find((m) => m.code === "NAY")!.tax_arrears).toBeGreaterThan(0);
    expect(d.mouzas.filter((m) => m.code === "SNT" || m.code === "BLP").reduce((s, m) => s + m.tax_arrears, 0)).toBeGreaterThan(0); // prettier-ignore
    expect(d.tax.holdings).toBe(d.tax.paid + d.tax.arrears);
    expect(d.pipeline).toMatchObject({ sub_registrar: 0, union_land: 0, ac_land: 0 }); // no applications after a reset
  });
});
