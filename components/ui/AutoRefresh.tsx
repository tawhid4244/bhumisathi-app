"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useLang } from "../i18n/LangProvider";

/**
 * Re-fetches the page's server data every few seconds while it is visible, so a dashboard on a
 * projector changes as soon as someone acts on another device. Paused in background tabs.
 */
export function AutoRefresh({ seconds = 8 }: { seconds?: number }) {
  const router = useRouter();
  const { t } = useLang();
  useEffect(() => {
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, seconds * 1000);
    return () => window.clearInterval(id);
  }, [router, seconds]);
  return (
    <p className="inline-flex items-center gap-2 text-sm text-ink-soft" data-testid="live">
      <span aria-hidden="true" className="size-2.5 animate-pulse rounded-full bg-verdict-green" />
      {t(`লাইভ — প্রতি ${seconds} সেকেন্ডে হালনাগাদ`, `Live — updates every ${seconds} s`)}
    </p>
  );
}
