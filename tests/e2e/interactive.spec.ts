import { expect, test, type Page } from "@playwright/test";
import { SIGNED_OUT } from "./auth-files";
import { resetDemo } from "./helpers";

// The interactivity review (28 Nov): voice up front, the report read aloud, the verdict in view,
// the title-history timeline, Bangla digits as you type, and the live district dashboard.

test.use({ storageState: SIGNED_OUT }); // all of this must work for a visitor without an account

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
const spoken = (page: Page) => page.evaluate(() => (window as unknown as { __spoken: string[] }).__spoken); // prettier-ignore

test.beforeEach(async ({ request }) => {
  await resetDemo(request);
});

test("home: the big voice button opens Sathi with the mic ready, no login", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("home-voice").click();
  await expect(page).toHaveURL(/\/chat$/);
  await expect(page.getByTestId("big-mic")).toBeVisible();
});

test("report: read aloud in Bangla — place, verdict, advice and reasons", async ({ page }) => {
  await fakeSpeaker(page);
  await page.goto("/check?mouza=nayapara&by=dag&no=142");
  await page.getByTestId("read-aloud").click();
  await expect.poll(async () => (await spoken(page)).join(" ")).toMatch(/নয়াপাড়া মৌজা, ১৪২ নম্বর দাগ।.*লাল/); // prettier-ignore
});

test("report on a phone: the verdict is in view right after the search", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 740 });
  await page.goto("/check?mouza=nayapara&by=dag&no=141");
  await expect(page.locator("[data-verdict]").first()).toBeInViewport();
});

test("title timeline: tap a survey to see its owners; the court case links its law", async ({
  page,
}) => {
  await page.goto("/check?mouza=nayapara&by=dag&no=142");
  const tl = page.getByTestId("title-timeline");
  await expect(tl.getByRole("tab", { selected: true })).toHaveAttribute("data-station", "today");
  await tl.locator('[data-station="CS"]').click();
  await expect(tl.getByTestId("timeline-panel")).toContainText("সিএস জরিপ (১৯১৫)");
  const kase = tl.locator('[data-event="case"]');
  await expect(kase).toBeVisible();
  await expect(kase.getByRole("link")).toContainText("ধারা ৫২");
});

test("Bangla mode: typed digits show as Bangla, and the search still works", async ({ page }) => {
  await page.goto("/check");
  const box = page.locator('input[name="no"]');
  await box.pressSequentially("145");
  await expect(box).toHaveValue("১৪৫");
  await page.getByRole("button", { name: "যাচাই করুন" }).click();
  await expect(page.locator("[data-verdict]").first()).toBeVisible();
});

test("district dashboard shows it is live", async ({ page }) => {
  await page.goto("/district");
  await expect(page.getByTestId("live")).toContainText("লাইভ");
});
