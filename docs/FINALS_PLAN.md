# Finals plan (Congress Day, 26 Dec 2026) — target: feature-complete by 20 Dec

Decisions (team, 27 Nov): three offices approve every ownership change — Sub-Registrar,
Union Land Office (Tahsil), AC Land; demo district = Manikganj, Saturia upazila (real names,
fictional mouzas and people, labelled synthetic); voice = Gemini listening + a Bangla TTS slot;
push to main after every green step.

Constraint found tonight: the cloud database migration is blocked for the agent. New features
must work on the live site without new tables (graceful fallback), and the team runs
`npm run cloud:migrate` once to switch on the rest.

## Step 1 — Congress requirements (guide §9–11, portal gaps)
- One-click judge access: `/demo-user`, `/demo-officer`, `/demo-admin` (+ office desks), no
  password typing; demo accounts are created by the app on first use (synthetic only).
- Guide routes for judges: `/app`, `/architecture`, `/security`, `/data`, `/presentation`,
  `/pitchdeck` → the matching `/docs` section; `/audit` → one-click audit report (audit-chain
  check, controls, live counts).
- MCP over Streamable HTTP (`/api/mcp`) with the same 10 read-only tools, rate-limited.
- Land knowledge graph tool (`title_graph`): owner → khatian → dag → deed → law links, used by
  Sathi AI to explain a chain of title; drawn on the check page.

## Step 2 — Demo district
- Mouzas move to Manikganj district, Saturia upazila (fictional mouzas, synthetic people).

## Step 3 — Three-office approval (removing the dalal)
- Mutation after a sale needs: Sub-Registrar (deed genuine and registered) → Union Land Office
  (field possession + land tax clear) → AC Land (hearing and final order). Each office has its
  own desk; the citizen sees a live timeline with the legal time limit, fixed online fees and a
  "no middleman needed" note; nothing changes in the ledger until all three approve.

## Step 4 — Voice-first Sathi for rural users
- Tap-to-talk records audio → Gemini transcribes Bangla (works on every browser, not only
  Chrome); numbers read back before any action; big mic, hands-free conversation mode,
  slower clear speech.
- Speaking: device voice now; `GOOGLE_TTS_API_KEY` switches on Google Cloud Bangla voices
  (commercial use OK). Meta MMS is ruled out (non-commercial licence).

## Step 5 — Interactivity (then review with the team)

Each step: tests + `npm run check` + production build green → commit → push → check live.
