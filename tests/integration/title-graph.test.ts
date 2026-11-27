import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runTool } from "@/lib/tools/registry";
import { closeSql, getSql } from "@/lib/sql";
import { seed } from "@/scripts/seed";

const sql = getSql();
beforeAll(() => seed(sql));
afterAll(() => closeSql());

type Graph = { nodes: { id: string; type: string }[]; edges: { from: string; to: string; rel: string }[]; story_en: string[] }; // prettier-ignore
const graph = (dag_no: number) => runTool("title_graph", { mouza: "Nayapara", dag_no }, { user: null }) as Promise<Graph>; // prettier-ignore

describe("land knowledge graph (title_graph)", () => {
  it("dag 145: four surveys in order, today's holder, linked to the mutation law", async () => {
    const g = await graph(145);
    const khatians = g.nodes.filter((n) => n.type === "khatian").map((n) => n.id);
    expect(khatians.map((k) => k.split(":")[1]!.slice(0, 2))).toEqual(["CS", "SA", "RS", "BS"]);
    // the surveys are chained CS → SA → RS → BS
    expect(g.edges.filter((e) => e.rel === "next_survey")).toHaveLength(3);
    expect(g.edges).toContainEqual({ from: "person:Md. Rahim Uddin", to: expect.stringMatching(/^dag:/), rel: "holds" }); // prettier-ignore
    expect(g.nodes.some((n) => n.id === "law:sat-1950-s143")).toBe(true);
    expect(g.story_en[0]).toMatch(/^CS survey/);
  });

  it("dag 142: the court case is in the graph with the lis pendens law", async () => {
    const g = await graph(142);
    const kase = g.nodes.find((n) => n.type === "case")!;
    expect(g.edges).toContainEqual({ from: expect.stringMatching(/^dag:/), to: kase.id, rel: "disputed_in" }); // prettier-ignore
    expect(g.edges).toContainEqual({ from: kase.id, to: "law:tpa-1882-s52", rel: "governed_by" });
  });

  it("every edge points at a node that exists", async () => {
    for (const d of [141, 142, 145, 146]) {
      const g = await graph(d);
      const ids = new Set(g.nodes.map((n) => n.id));
      for (const e of g.edges) expect(ids.has(e.from) && ids.has(e.to)).toBe(true);
    }
  });
});
