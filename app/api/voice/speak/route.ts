import { z } from "zod";
import { agentGate } from "@/lib/ai/agent-gate";
import { MAX_TTS_CHARS, synthesize, ttsEnabled } from "@/lib/ai/tts";
import { speakable } from "@/lib/voice";

const body = z.object({ text: z.string().trim().min(1).max(4000), lang: z.enum(["bn", "en"]) });

// POST /api/voice/speak {text, lang} → audio/mpeg (natural Bangla voice), or 204 when server TTS
// is not configured (the browser then uses the device voice). Same gate as Sathi AI.
export async function POST(request: Request) {
  if (!ttsEnabled()) return new Response(null, { status: 204 });
  const { deny } = await agentGate(request);
  if (deny) return deny;
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: { bn: "লেখা নেই।", en: "No text." } }, { status: 400 }); // prettier-ignore
  try {
    const mp3 = await synthesize(speakable(parsed.data.text, MAX_TTS_CHARS), parsed.data.lang);
    if (!mp3) return new Response(null, { status: 204 });
    return new Response(new Uint8Array(mp3), {
      headers: { "content-type": "audio/mpeg", "cache-control": "private, max-age=3600" },
    });
  } catch (err) {
    console.error("tts failed", err);
    return new Response(null, { status: 204 }); // the device voice takes over
  }
}
