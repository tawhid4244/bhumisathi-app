import { agentGate } from "@/lib/ai/agent-gate";
import { audioType, MAX_AUDIO_BYTES, transcribe, TranscribeNotConfiguredError } from "@/lib/ai/transcribe"; // prettier-ignore

// POST /api/voice/transcribe?lang=bn  body: the recorded audio (Content-Type audio/webm, mp4…)
// → { text }. Same gate as Sathi AI: signed-in users, 15 a minute / 300 a day. Nothing is stored.
export async function POST(request: Request) {
  const { deny } = await agentGate();
  if (deny) return deny;
  const type = audioType(request.headers.get("content-type"));
  if (!type) return Response.json({ error: { bn: "এই ধরনের অডিও নেওয়া যায় না।", en: "Unsupported audio type." } }, { status: 415 }); // prettier-ignore
  const declared = Number(request.headers.get("content-length") ?? 0);
  if (declared > MAX_AUDIO_BYTES) return tooLong();
  const audio = Buffer.from(await request.arrayBuffer());
  if (audio.length > MAX_AUDIO_BYTES) return tooLong();
  if (audio.length < 1000) return Response.json({ text: "" }); // a tap without speech
  const lang = new URL(request.url).searchParams.get("lang") === "en" ? "en" : "bn";
  try {
    return Response.json({ text: await transcribe(audio, type, lang) });
  } catch (err) {
    if (err instanceof TranscribeNotConfiguredError) {
      return Response.json({ error: { bn: "কণ্ঠস্বর বোঝার এআই চালু করা হয়নি।", en: err.message } }, { status: 503 }); // prettier-ignore
    }
    if ((err as { status?: number }).status === 429) {
      return Response.json({ error: { bn: "আজকের বিনামূল্যের এআই সীমা শেষ। লিখে জিজ্ঞাসা করুন।", en: "AI quota used up for today. Please type instead." } }, { status: 429 }); // prettier-ignore
    }
    console.error("transcribe failed", err);
    return Response.json({ error: { bn: "কথা বোঝা যায়নি। আবার বলুন বা লিখুন।", en: "Could not understand. Please try again or type." } }, { status: 502 }); // prettier-ignore
  }
}

const tooLong = () =>
  Response.json({ error: { bn: "রেকর্ডিং খুব লম্বা — ছোট করে বলুন।", en: "Recording too long — please keep it short." } }, { status: 413 }); // prettier-ignore
