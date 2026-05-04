"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export function FooterShareButton() {
  const [label, setLabel] = useState("Copy link");
  const resetTimer = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (resetTimer.current != null) window.clearTimeout(resetTimer.current);
    };
  }, []);

  const copy = useCallback(async () => {
    if (resetTimer.current != null) {
      window.clearTimeout(resetTimer.current);
      resetTimer.current = null;
    }
    try {
      await navigator.clipboard.writeText(window.location.href);
      setLabel("Copied");
    } catch {
      setLabel("Copy failed");
    }
    resetTimer.current = window.setTimeout(() => setLabel("Copy link"), 2200);
  }, []);

  return (
    <button
      type="button"
      aria-label="Copy link to this page"
      onClick={() => void copy()}
      className="font-mono text-[10px] text-neutral-400 underline-offset-2 transition-colors hover:text-cyan-200/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/50 focus-visible:ring-offset-2 focus-visible:ring-offset-[#050608] sm:text-[11px]"
    >
      <span aria-live="polite">{label}</span>
    </button>
  );
}
