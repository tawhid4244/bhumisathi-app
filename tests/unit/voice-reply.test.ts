import { describe, expect, it } from "vitest";
import { audioType } from "@/lib/ai/transcribe";
import { isStop, yesNo } from "@/lib/voice-reply";

describe("spoken yes / no to the read-back", () => {
  it.each(["হ্যাঁ", "হ্যাঁ, ঠিক আছে", "জি", "ঠিক আছে।", "আচ্ছা পাঠান", "Yes", "ok"])("%s → yes", (s) => {
    expect(yesNo(s)).toBe("yes");
  });
  it.each(["না", "না না", "ঠিক না", "ভুল", "ঠিক নেই", "No", "wrong"])("%s → no", (s) => {
    expect(yesNo(s)).toBe("no");
  });
  it.each(["", "একশো পঁয়তাল্লিশ", "জমিটা কার", "হয়তো"])("%s → unclear (ask again)", (s) => {
    expect(yesNo(s)).toBeNull();
  });
  it("a negation wins over the word it contains", () => {
    expect(yesNo("ঠিক না")).toBe("no");
  });
});

describe("conversation mode stop words", () => {
  it("stops on থামো / বন্ধ করুন / stop, not on a question", () => {
    expect(isStop("থামো")).toBe(true);
    expect(isStop("বন্ধ করুন।")).toBe(true);
    expect(isStop("Stop")).toBe(true);
    expect(isStop("দাগ ১৪৫ থামো কেন")).toBe(false);
  });
});

describe("audio upload types", () => {
  it("accepts recorder formats, strips codec parameters, refuses others", () => {
    expect(audioType("audio/webm;codecs=opus")).toBe("audio/webm");
    expect(audioType("audio/mp4")).toBe("audio/mp4");
    expect(audioType("video/mp4")).toBeNull();
    expect(audioType("text/plain")).toBeNull();
    expect(audioType(null)).toBeNull();
  });
});
