// Spoken answers to Sathi's read-back question ("আপনি কি ১৪৫ নম্বর দাগ বলেছেন? ঠিক আছে?"), so a
// person who cannot read the screen can confirm by voice. Unclear answers return null: Sathi asks
// again rather than guess — a wrong "yes" could act on the wrong plot.

const YES = ["হ্যাঁ", "হ্যা", "হা", "হুম", "জি", "জ্বি", "জি হ্যাঁ", "ঠিক আছে", "ঠিক", "সঠিক", "আচ্ছা", "পাঠান", "হ্যাঁ ঠিক আছে", "yes", "yeah", "ok", "okay", "right", "correct", "send"]; // prettier-ignore
const NO = ["না", "নাহ", "না না", "ভুল", "ঠিক না", "ঠিক নেই", "সঠিক না", "বাদ", "বাতিল", "আবার", "no", "nope", "wrong", "cancel", "again"]; // prettier-ignore

const clean = (s: string) =>
  s
    .normalize("NFC")
    .toLowerCase()
    .replace(/[।,.!?'"“”‘’\-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

/** "yes" / "no" when the whole reply is clearly one of them, else null (ask again). */
export function yesNo(heard: string): "yes" | "no" | null {
  const t = clean(heard);
  if (!t) return null;
  // Negations first: "ঠিক না" contains "ঠিক".
  if (NO.some((w) => t === w || t.startsWith(`${w} `) || t.endsWith(` ${w}`))) return "no";
  if (YES.some((w) => t === w || t.startsWith(`${w} `) || t.endsWith(` ${w}`))) return "yes";
  return null;
}

/** Words that end hands-free conversation mode. */
export function isStop(heard: string): boolean {
  return /^(থামো|থামুন|বন্ধ করো|বন্ধ করুন|শেষ|stop|bye|বিদায়)$/.test(clean(heard));
}
