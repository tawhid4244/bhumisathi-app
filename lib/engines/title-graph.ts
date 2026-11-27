import type { DagFacts } from "./records";

// The land knowledge graph of one plot: the dag, its record in each survey (CS → SA → RS → BS),
// the people on each record, today's holders, deeds not yet mutated, bainas, mortgages, court
// cases — and the law sections that govern each of them (ids in content/laws, so every legal link
// is citable). Sathi AI uses it to explain how land passed from hand to hand (graph retrieval
// next to the text RAG over the law library). Pure function over loadDagFacts(): easy to test.

export type NodeType = "dag" | "khatian" | "person" | "deed" | "baina" | "lien" | "case" | "law";

export interface GraphNode {
  id: string;
  type: NodeType;
  label_bn: string;
  label_en: string;
}

export interface GraphEdge {
  from: string;
  to: string;
  rel: "recorded_in" | "listed_on" | "holds" | "sold_by" | "bought_by" | "covers" | "promised_to" | "mortgaged_to" | "disputed_in" | "next_survey" | "governed_by"; // prettier-ignore
}

export interface TitleGraph {
  nodes: GraphNode[];
  edges: GraphEdge[];
  /** The chain of title as plain sentences, oldest first. */
  story_bn: string[];
  story_en: string[];
}

const bn = (n: number | string) => String(n).replace(/\d/g, (d) => "০১২৩৪৫৬৭৮৯"[Number(d)]!);
const SURVEY_BN = { CS: "সিএস", SA: "এসএ", RS: "আরএস", BS: "বিএস" } as const;

// Which cited law governs which kind of fact (content/laws/*.md).
const LAW = {
  "sat-1950-s143": ["মুটেশন: রেকর্ড হালনাগাদ (রাষ্ট্রীয় অধিগ্রহণ ও প্রজাস্বত্ব আইন ১৯৫০, ধারা ১৪৩)", "Mutation: keeping the record-of-rights (SAT Act 1950, s.143)"], // prettier-ignore
  "registration-1908-s17": ["বাধ্যতামূলক নিবন্ধন (রেজিস্ট্রেশন আইন ১৯০৮, ধারা ১৭)", "Compulsory registration (Registration Act 1908, s.17)"], // prettier-ignore
  "registration-1908-s17a": [
    "বায়নাপত্র নিবন্ধন (ধারা ১৭ক)",
    "Registered sale agreement — baina (s.17A)",
  ],
  "tpa-1882-s52": ["মামলা চলাকালীন হস্তান্তর (সম্পত্তি হস্তান্তর আইন ১৮৮২, ধারা ৫২)", "Transfer pending suit — lis pendens (TPA 1882, s.52)"], // prettier-ignore
  "lcpra-2023-s4": ["নিজের অংশের বেশি বিক্রি অপরাধ (ভূমি অপরাধ আইন ২০২৩, ধারা ৪)", "Selling more than one's share is an offence (LCPRA 2023, s.4)"], // prettier-ignore
} as const;

export function titleGraph(f: DagFacts): TitleGraph {
  const nodes = new Map<string, GraphNode>();
  const edges: GraphEdge[] = [];
  const node = (id: string, type: NodeType, label_bn: string, label_en: string) => {
    if (!nodes.has(id)) nodes.set(id, { id, type, label_bn, label_en });
    return id;
  };
  const person = (bnName: string, enName: string) => node(`person:${enName}`, "person", bnName, enName); // prettier-ignore
  const law = (id: keyof typeof LAW) => node(`law:${id}`, "law", LAW[id][0], LAW[id][1]);

  const d = f.dag;
  const dag = node(`dag:${d.id}`, "dag", `${d.mouza_bn} মৌজা, দাগ ${bn(d.dag_no)}`, `${d.mouza_en} mouza, dag ${d.dag_no}`); // prettier-ignore
  const story_bn: string[] = [];
  const story_en: string[] = [];

  let prev: string | null = null;
  for (const c of f.chain) {
    const k = node(`khatian:${c.survey}-${c.khatian_no}`, "khatian", `${SURVEY_BN[c.survey]} খতিয়ান ${bn(c.khatian_no)} (${bn(c.year)})`, `${c.survey} khatian ${c.khatian_no} (${c.year})`); // prettier-ignore
    edges.push({ from: dag, to: k, rel: "recorded_in" });
    if (prev) edges.push({ from: prev, to: k, rel: "next_survey" });
    prev = k;
    for (const o of c.owners) edges.push({ from: person(o.name_bn, o.name_en), to: k, rel: "listed_on" }); // prettier-ignore
    story_bn.push(`${SURVEY_BN[c.survey]} জরিপ (${bn(c.year)}): খতিয়ান ${bn(c.khatian_no)}-এ ${c.owners.map((o) => `${o.name_bn} (${bn(o.share_dec)} শতক)`).join(", ")}।`); // prettier-ignore
    story_en.push(`${c.survey} survey (${c.year}): khatian ${c.khatian_no} lists ${c.owners.map((o) => `${o.name_en} (${o.share_dec} dec)`).join(", ")}.`); // prettier-ignore
  }
  if (f.chain.length > 1) edges.push({ from: dag, to: law("sat-1950-s143"), rel: "governed_by" });

  for (const h of f.holders.filter((x) => x.recorded_dec > 0)) {
    edges.push({ from: person(h.name_bn, h.name_en), to: dag, rel: "holds" });
  }
  for (const u of f.unmutated_deeds) {
    const deed = node(`deed:${u.deed_no}`, "deed", `দলিল ${bn(u.deed_no)} (${bn(u.registered_on)})`, `Deed ${u.deed_no} (${u.registered_on})`); // prettier-ignore
    edges.push({ from: deed, to: dag, rel: "covers" }, { from: deed, to: person(u.seller_bn, u.seller_bn), rel: "sold_by" }, { from: deed, to: person(u.buyer_bn, u.buyer_bn), rel: "bought_by" }, { from: deed, to: law("registration-1908-s17"), rel: "governed_by" }, { from: deed, to: law("sat-1950-s143"), rel: "governed_by" }); // prettier-ignore
    story_bn.push(`দলিল ${bn(u.deed_no)}: ${u.seller_bn} → ${u.buyer_bn}, ${bn(u.area_dec)} শতক; নামজারি ${u.mutation_status ?? "এখনো হয়নি"}।`); // prettier-ignore
    story_en.push(`Deed ${u.deed_no}: ${u.seller_bn} → ${u.buyer_bn}, ${u.area_dec} dec; mutation ${u.mutation_status ?? "not done yet"}.`); // prettier-ignore
  }
  for (const b of f.bainas) {
    const id = node(`baina:${b.id}`, "baina", `বায়না ${b.id}`, `Baina ${b.id}`);
    edges.push({ from: id, to: dag, rel: "covers" }, { from: id, to: person(b.buyer_bn, b.buyer_bn), rel: "promised_to" }, { from: id, to: law("registration-1908-s17a"), rel: "governed_by" }); // prettier-ignore
    story_bn.push(
      `বায়না ${b.id}: ${bn(b.area_dec)} শতক ${b.buyer_bn}-এর জন্য সংরক্ষিত, ${bn(b.expires_on)} পর্যন্ত।`,
    );
    story_en.push(
      `Baina ${b.id}: ${b.area_dec} dec reserved for ${b.buyer_bn} until ${b.expires_on}.`,
    );
  }
  for (const l of f.liens) {
    const id = node(`lien:${l.id}`, "lien", `বন্ধক ${l.id}`, `Mortgage ${l.id}`);
    edges.push({ from: id, to: dag, rel: "covers" }, { from: id, to: person(l.lender_bn, l.lender_en), rel: "mortgaged_to" }); // prettier-ignore
    story_bn.push(`বন্ধক ${l.id}: ${bn(l.area_dec)} শতক ${l.lender_bn}-এর কাছে।`);
    story_en.push(`Mortgage ${l.id}: ${l.area_dec} dec to ${l.lender_en}.`);
  }
  for (const c of f.cases) {
    const id = node(`case:${c.case_no}`, "case", `মামলা ${c.case_no}`, `Case ${c.case_no}`);
    edges.push({ from: dag, to: id, rel: "disputed_in" }, { from: id, to: law("tpa-1882-s52"), rel: "governed_by" }); // prettier-ignore
    story_bn.push(`মামলা ${c.case_no} (${c.court_bn}): ${c.summary_bn}`);
    story_en.push(`Case ${c.case_no} (${c.court_en}): ${c.summary_en}`);
  }
  if (f.blocked_attempts.length) edges.push({ from: dag, to: law("lcpra-2023-s4"), rel: "governed_by" }); // prettier-ignore

  return { nodes: [...nodes.values()], edges, story_bn, story_en };
}
