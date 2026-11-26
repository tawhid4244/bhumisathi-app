// Browser side of server speech-to-text: record the microphone, stop by itself after the person
// stops talking, send the clip to /api/voice/transcribe. Works where the Web Speech API does not
// (iPhone Safari, Firefox) and needs no Google speech service on the phone.

export const canRecord = () =>
  typeof window !== "undefined" &&
  typeof window.MediaRecorder !== "undefined" &&
  !!navigator.mediaDevices?.getUserMedia;

/** The first container this browser can record (Chrome/Firefox: webm, Safari: mp4). */
function pickType(): string {
  const options = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"];
  return options.find((t) => MediaRecorder.isTypeSupported(t)) ?? "";
}

export interface Recording {
  /** Resolves with the clip when recording ends (silence, stop() or the time limit). */
  done: Promise<Blob>;
  stop(): void;
  cancel(): void;
}

/**
 * Start recording. Ends automatically 1.4 s after speech stops (once something was said), after
 * 6 s of silence at the start, or after 30 s. `onLevel` gets 0..1 for a live level meter.
 */
export async function startRecording(onLevel?: (level: number) => void): Promise<Recording> {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
  });
  const type = pickType();
  const rec = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
  const chunks: Blob[] = [];
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);

  const ctx = new AudioContext();
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 1024;
  ctx.createMediaStreamSource(stream).connect(analyser);
  const buf = new Uint8Array(analyser.fftSize);

  let cancelled = false;
  let heard = false;
  let quietSince = performance.now();
  const started = performance.now();
  let timer = 0;

  const finish = () => {
    window.clearInterval(timer);
    if (rec.state !== "inactive") rec.stop();
  };
  timer = window.setInterval(() => {
    analyser.getByteTimeDomainData(buf);
    let sum = 0;
    for (const v of buf) sum += ((v - 128) / 128) ** 2;
    const level = Math.min(1, Math.sqrt(sum / buf.length) * 4);
    onLevel?.(level);
    const now = performance.now();
    if (level > 0.08) {
      heard = true;
      quietSince = now;
    }
    if ((heard && now - quietSince > 1400) || (!heard && now - started > 6000) || now - started > 30000) finish(); // prettier-ignore
  }, 100);

  const done = new Promise<Blob>((resolve, reject) => {
    rec.onstop = () => {
      stream.getTracks().forEach((t) => t.stop());
      void ctx.close();
      if (cancelled) reject(new DOMException("cancelled", "AbortError"));
      else resolve(new Blob(chunks, { type: rec.mimeType || type || "audio/webm" }));
    };
  });
  rec.start(250);
  return {
    done,
    stop: finish,
    cancel: () => {
      cancelled = true;
      finish();
    },
  };
}

/** Send a clip to the server and get the words back ("" when nothing was said). */
export async function transcribeClip(clip: Blob, lang: "bn" | "en"): Promise<string> {
  const res = await fetch(`/api/voice/transcribe?lang=${lang}`, {
    method: "POST",
    headers: { "content-type": clip.type.split(";")[0] || "audio/webm" },
    body: clip,
  });
  const json = (await res.json().catch(() => ({}))) as { text?: string; error?: { bn: string; en: string } }; // prettier-ignore
  if (!res.ok) throw Object.assign(new Error(json.error?.en ?? "transcribe failed"), { info: json.error }); // prettier-ignore
  return json.text ?? "";
}

// ---------- speaking ----------

let serverVoice: boolean | null = null; // learned on first use: is /api/voice/speak configured?
let current: HTMLAudioElement | null = null;

/** True if the device has a Bangla voice for speechSynthesis (otherwise Bangla is read badly). */
export function deviceHasBangla(): boolean {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return false;
  return window.speechSynthesis.getVoices().some((v) => v.lang.toLowerCase().startsWith("bn"));
}

/**
 * Speak with the natural server voice if configured, else the device voice (a little slower,
 * clearer). `onEnd` runs when speaking finishes — used to reopen the mic in conversation mode.
 */
export async function speakAloud(
  text: string,
  lang: "bn" | "en",
  onEnd?: () => void,
): Promise<"server" | "device" | "none"> {
  stopAloud();
  if (serverVoice !== false) {
    try {
      const res = await fetch("/api/voice/speak", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ text, lang }),
      });
      if (res.status === 200) {
        serverVoice = true;
        const url = URL.createObjectURL(await res.blob());
        current = new Audio(url);
        current.onended = () => {
          URL.revokeObjectURL(url);
          onEnd?.();
        };
        await current.play();
        return "server";
      }
      if (res.status === 204) serverVoice = false;
    } catch {
      // network trouble: fall through to the device voice
    }
  }
  // An English voice reading Bangla script is unintelligible: better say nothing.
  if (lang === "bn" && !deviceHasBangla()) {
    onEnd?.();
    return "none";
  }
  const { speak } = await import("./voice");
  speak(text, lang, onEnd);
  return "device";
}

export function stopAloud(): void {
  if (current) {
    current.pause();
    current = null;
  }
  if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
}
