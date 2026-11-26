// Text → natural Bangla speech on the server (Google Cloud Text-to-Speech, commercial use allowed).
// Off until GOOGLE_TTS_API_KEY is set; the browser then falls back to the device voice, which on
// many phones and PCs has no Bangla. Meta MMS was ruled out: its licence is non-commercial.

export const ttsEnabled = () => !!process.env.GOOGLE_TTS_API_KEY;

const VOICE = {
  bn: { languageCode: "bn-IN", name: process.env.GOOGLE_TTS_VOICE_BN || "bn-IN-Wavenet-A" },
  en: { languageCode: "en-IN", name: process.env.GOOGLE_TTS_VOICE_EN || "en-IN-Wavenet-A" },
};

export const MAX_TTS_CHARS = 1200;

/** MP3 bytes for the text, or null when TTS is not configured. */
export async function synthesize(text: string, lang: "bn" | "en"): Promise<Buffer | null> {
  const key = process.env.GOOGLE_TTS_API_KEY;
  if (!key) return null;
  const res = await fetch("https://texttospeech.googleapis.com/v1/text:synthesize", {
    method: "POST",
    // the key goes in a header, never in the URL (it would end up in logs)
    headers: { "content-type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({
      input: { text: text.slice(0, MAX_TTS_CHARS) },
      voice: VOICE[lang],
      // a little slower than normal: clearer for older and first-time listeners
      audioConfig: { audioEncoding: "MP3", speakingRate: 0.9 },
    }),
  });
  if (!res.ok) throw new Error(`TTS failed: ${res.status}`);
  const { audioContent } = (await res.json()) as { audioContent?: string };
  return audioContent ? Buffer.from(audioContent, "base64") : null;
}
