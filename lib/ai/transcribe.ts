import { GoogleGenAI } from "@google/genai";
import { normalizeTranscript } from "./bn-numbers";
import { DEFAULT_GEMINI_FALLBACKS } from "./gemini";

// Speech → text on the server, for phones and browsers without a speech engine (iPhone Safari,
// Firefox, many cheap Androids offline from Google's service). The browser records a short clip;
// Gemini writes down what was said. Measured: ~4 s for a 10 s Bangla clip on Flash-Lite, word for
// word. The audio is not stored anywhere.

export const AUDIO_TYPES = ["audio/webm", "audio/ogg", "audio/mp4", "audio/mpeg", "audio/aac", "audio/wav", "audio/x-m4a"] as const; // prettier-ignore
export const MAX_AUDIO_BYTES = 2 * 1024 * 1024; // ~2 minutes of compressed speech

const PROMPT: Record<"bn" | "en", string> = {
  bn: "This is a citizen speaking to a land-services assistant in Bangladesh, in Bangla (possibly with a rural accent or some English words). Write down exactly what was said, in Bangla script. Write numbers as digits. Do not answer, translate or add anything. If nothing intelligible was said, return an empty line.",
  en: "Write down exactly what was said, in English. Write numbers as digits. Do not answer or add anything. If nothing intelligible was said, return an empty line.",
};

export class TranscribeNotConfiguredError extends Error {}

/** The audio type without parameters ("audio/webm;codecs=opus" → "audio/webm"), if allowed. */
export function audioType(header: string | null): (typeof AUDIO_TYPES)[number] | null {
  const t = (header ?? "").split(";")[0]!.trim().toLowerCase();
  return (AUDIO_TYPES as readonly string[]).includes(t)
    ? (t as (typeof AUDIO_TYPES)[number])
    : null;
}

export async function transcribe(
  audio: Buffer,
  mimeType: string,
  lang: "bn" | "en",
): Promise<string> {
  if ((process.env.AI_PROVIDER || "").toLowerCase() === "mock") {
    // Tests and offline demos: a fixed, known sentence.
    return normalizeTranscript(lang === "bn" ? "একশো পঁয়তাল্লিশ নম্বর দাগের জমি কেনা নিরাপদ কিনা" : "is dag 145 safe to buy"); // prettier-ignore
  }
  const key = process.env.AI_API_KEY || process.env.GEMINI_API_KEY;
  if ((process.env.AI_PROVIDER || "").toLowerCase() !== "gemini" || !key) {
    throw new TranscribeNotConfiguredError("Voice transcription needs AI_PROVIDER=gemini and AI_API_KEY."); // prettier-ignore
  }
  const ai = new GoogleGenAI({ apiKey: key });
  // Flash-Lite first: fast and accurate enough for speech; larger models only if it is busy.
  const chain = [...new Set([process.env.AI_STT_MODEL || "gemini-3.1-flash-lite", ...DEFAULT_GEMINI_FALLBACKS])]; // prettier-ignore
  let lastError: unknown;
  for (const model of chain) {
    try {
      const res = await ai.models.generateContent({
        model,
        contents: [{ role: "user", parts: [{ inlineData: { mimeType, data: audio.toString("base64") } }, { text: PROMPT[lang] }] }], // prettier-ignore
        config: { temperature: 0, maxOutputTokens: 1024 },
      });
      return normalizeTranscript((res.text ?? "").trim());
    } catch (err) {
      lastError = err;
      const status = (err as { status?: number }).status;
      if (status !== 429 && status !== 503 && status !== 500) break; // not a "busy" error: stop
    }
  }
  throw lastError;
}
