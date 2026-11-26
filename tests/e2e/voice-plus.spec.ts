import { expect, test, type Page } from "@playwright/test";
import { resetDemo } from "./helpers";

// Voice for everyone: (1) a browser without a speech engine (iPhone Safari, Firefox) records the
// question and our server writes it down (mock provider in tests: a fixed Bangla sentence about
// dag 145); (2) conversation mode — the person answers Sathi's read-back by voice.

const spoken = (page: Page) => page.evaluate(() => (window as unknown as { __spoken: string[] }).__spoken); // prettier-ignore

/** A device with a Bangla voice whose speech "finishes" at once (so conversation mode goes on). */
async function fakeSpeaker(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as Record<string, unknown>;
    w.__spoken = [] as string[];
    Object.defineProperty(window, "speechSynthesis", {
      configurable: true,
      value: {
        speak: (u: { text: string; onend?: () => void }) => {
          (w.__spoken as string[]).push(u.text);
          setTimeout(() => u.onend?.(), 30);
        },
        cancel: () => {},
        getVoices: () => [{ lang: "bn-BD", name: "Fake Bangla" }],
      },
    });
  });
}

test.beforeEach(async ({ request }) => {
  await resetDemo(request);
});

test("no speech engine: the clip is recorded and our server writes it down", async ({ page }) => {
  await fakeSpeaker(page);
  await page.addInitScript(() => {
    const w = window as unknown as Record<string, unknown>;
    delete w.webkitSpeechRecognition;
    delete w.SpeechRecognition;
    // A "microphone" that speaks (a tone) for 0.6 s and then goes quiet, so recording stops itself.
    navigator.mediaDevices.getUserMedia = async () => {
      const ctx = new AudioContext();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const dest = ctx.createMediaStreamDestination();
      osc.connect(gain).connect(dest);
      gain.gain.setValueAtTime(0.8, ctx.currentTime);
      gain.gain.setValueAtTime(0, ctx.currentTime + 0.6);
      osc.start();
      return dest.stream;
    };
  });
  await page.goto("/chat");
  await page.getByTestId("big-mic").click();
  const card = page.getByTestId("readback-card");
  await expect(card).toBeVisible({ timeout: 20_000 });
  await expect(card).toContainText("১৪৫");
  await expect.poll(() => spoken(page)).toContain("আপনি কি ১৪৫ নম্বর দাগ বলেছেন? ঠিক আছে?");
});

test("conversation mode: say the plot, answer 'হ্যাঁ' by voice, Sathi checks it", async ({
  page,
}) => {
  await fakeSpeaker(page);
  await page.addInitScript(() => {
    // The person says the question, then "হ্যাঁ" to the read-back; after that, silence.
    const queue = ["১৪৫ নম্বর দাগের জমি কেনা নিরাপদ কিনা দেখাও", "হ্যাঁ"];
    class FakeRecognition {
      lang = "";
      interimResults = false;
      continuous = false;
      maxAlternatives = 1;
      onresult: ((e: unknown) => void) | null = null;
      onerror: ((e: unknown) => void) | null = null;
      onend: (() => void) | null = null;
      start() {
        setTimeout(() => {
          const next = queue.shift();
          if (next) this.onresult?.({ results: [[{ transcript: next }]] });
          else this.onerror?.({ error: "no-speech" });
          this.onend?.();
        }, 50);
      }
      stop() {
        this.onend?.();
      }
      abort() {}
    }
    const w = window as unknown as Record<string, unknown>;
    w.webkitSpeechRecognition = FakeRecognition;
    w.SpeechRecognition = FakeRecognition;
  });
  await page.goto("/chat");
  await page.getByTestId("hands-free").check();
  await page.getByTestId("big-mic").click();
  // The spoken "হ্যাঁ" sends the question: the user bubble shows it and Sathi answers green.
  await expect(page.locator("[data-role=assistant]").last()).toContainText(/সবুজ|green/i, { timeout: 30_000 }); // prettier-ignore
  await expect(page.getByTestId("readback-card")).toHaveCount(0);
  const said = await spoken(page);
  expect(said[0]).toBe("আপনি কি ১৪৫ নম্বর দাগ বলেছেন? ঠিক আছে?");
  expect(said.length).toBeGreaterThanOrEqual(2); // the answer was read aloud too
});
