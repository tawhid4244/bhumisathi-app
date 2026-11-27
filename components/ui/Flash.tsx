"use client";

import { useEffect, useState } from "react";
import { T } from "../i18n/LangProvider";

/**
 * Shows a short confirmation sent with `window.dispatchEvent(new CustomEvent("bs-flash", { detail:
 * { bn, en } }))` — e.g. "step 1/3 done — sent to the Union Land Office" after the card that sent
 * it has left the page. Read out by screen readers (role=status).
 */
export function Flash() {
  const [msg, setMsg] = useState<{ bn: string; en: string } | null>(null);
  useEffect(() => {
    let timer = 0;
    const on = (e: Event) => {
      setMsg((e as CustomEvent<{ bn: string; en: string }>).detail);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setMsg(null), 12_000);
    };
    window.addEventListener("bs-flash", on);
    return () => {
      window.removeEventListener("bs-flash", on);
      window.clearTimeout(timer);
    };
  }, []);
  return (
    <div role="status" aria-live="polite" data-testid="flash">
      {msg ? (
        <p className="mb-4 rounded-xl border-2 border-verdict-green bg-green-50 p-3 font-semibold text-verdict-green">
          ✓ <T bn={msg.bn} en={msg.en} />
        </p>
      ) : null}
    </div>
  );
}
