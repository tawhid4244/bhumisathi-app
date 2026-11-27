import { z } from "zod";
import { jomiCheck } from "../engines/jomi-check";
import { loadDagFacts } from "../engines/records";
import { titleGraph } from "../engines/title-graph";
import { dagRef, dagRefOptionalMouza, ledgerStatusOutput, mouzaFor } from "./ledger-tools";
import { defineTool } from "./types";

const reason = z.object({
  code: z.string(),
  severity: z.enum(["red", "amber", "info"]),
  bn: z.string(),
  en: z.string(),
  basis: z.string().optional(),
});

const chainEntry = z.object({
  survey: z.enum(["CS", "SA", "RS", "BS"]),
  year: z.number(),
  khatian_no: z.number(),
  survey_dag_no: z.number(),
  area_dec: z.number(),
  owners: z.array(z.object({ name_bn: z.string(), name_en: z.string(), share_dec: z.number() })),
});

export const jomiReportSchema = z.object({
  verdict: z.enum(["red", "amber", "green"]),
  verdict_bn: z.string(),
  verdict_en: z.string(),
  advice_bn: z.string(),
  advice_en: z.string(),
  dag: ledgerStatusOutput.shape.dag,
  reasons: z.array(reason),
  chain: z.array(chainEntry),
  holders: ledgerStatusOutput.shape.holders,
  map_area_dec: z.number().nullable(),
  ledger_version: z.number(),
  checked_on: z.string(),
  disclaimer_bn: z.string(),
  disclaimer_en: z.string(),
  khatian_dags: z.array(z.number()).nullable(),
});

export type JomiReportOutput = z.infer<typeof jomiReportSchema>;

export const jomiCheckTool = defineTool({
  name: "jomi_check",
  kind: "read",
  description: {
    bn: "জমি কেনার আগে যাচাই: দাগ বা খতিয়ান নম্বর দিয়ে লাল/হলুদ/সবুজ রিপোর্ট, কারণ ও সিএস→বিএস রেকর্ড-ধারা।",
    en: "Check before you buy: red/amber/green report for a dag or khatian with reasons and the CS→BS record chain.",
  },
  input: z
    .object({
      mouza: dagRefOptionalMouza.shape.mouza,
      dag_no: dagRef.shape.dag_no.optional(),
      khatian_no: z.number().int().positive().max(99999).optional().describe("BS khatian number"),
      seller_id: z.number().int().positive().optional().describe("Check a specific seller"),
      area_dec: z
        .number()
        .positive()
        .max(100000)
        .optional()
        .describe("Area the seller wants to sell"),
    })
    .refine((v) => v.dag_no != null || v.khatian_no != null, {
      message: "dag_no or khatian_no is required",
    })
    .refine((v) => v.mouza != null || v.dag_no != null, {
      message: "mouza is required with a khatian number",
    }),
  output: jomiReportSchema,
  audit: (_i, o) => ({
    action: "view_report",
    mouza: o.dag.mouza_en,
    dag_no: o.dag.dag_no,
    detail: { verdict: o.verdict },
  }),
  handler: async (i) =>
    jomiCheck({
      mouza: await mouzaFor(i.mouza, i.dag_no!),
      dag_no: i.dag_no,
      khatian_no: i.khatian_no,
      context: { seller_id: i.seller_id, area_dec: i.area_dec },
    }),
});

const graphNode = z.object({
  id: z.string(),
  type: z.enum(["dag", "khatian", "person", "deed", "baina", "lien", "case", "law"]),
  label_bn: z.string(),
  label_en: z.string(),
});

// The plot's knowledge graph: who held it in each survey, deeds, bainas, mortgages, cases, and
// the law sections that govern each (graph retrieval alongside the text RAG over the laws).
export const titleGraphTool = defineTool({
  name: "title_graph",
  kind: "read",
  description: {
    bn: "দাগের জ্ঞান-গ্রাফ: সিএস→বিএস প্রতিটি জরিপে কারা ছিলেন, দলিল, বায়না, বন্ধক, মামলা ও সংশ্লিষ্ট আইনের ধারা — জমি কীভাবে হাত বদলেছে তা ব্যাখ্যা করতে।",
    en: "The plot's knowledge graph: who held it in each survey CS→BS, deeds, bainas, mortgages, cases and the governing law sections — to explain how the land changed hands.",
  },
  input: z.object({ mouza: dagRefOptionalMouza.shape.mouza, dag_no: dagRef.shape.dag_no }),
  output: z.object({
    nodes: z.array(graphNode),
    edges: z.array(z.object({ from: z.string(), to: z.string(), rel: z.string() })),
    story_bn: z.array(z.string()),
    story_en: z.array(z.string()),
  }),
  audit: (i) => ({ action: "view_report", mouza: i.mouza, dag_no: i.dag_no, detail: { graph: true } }), // prettier-ignore
  handler: async (i) => titleGraph(await loadDagFacts(await mouzaFor(i.mouza, i.dag_no), i.dag_no)),
});
