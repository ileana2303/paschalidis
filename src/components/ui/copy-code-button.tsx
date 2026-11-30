"use client";

import { useEffect, useRef, useState, type MouseEvent } from "react";
import { Check, Copy } from "@/lib/icons/lucide";

interface CopyCodeButtonProps {
  code: string | number | null | undefined;
  className?: string;
  stopPropagation?: boolean;
}

async function copyText(value: string) {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(value);
      return;
    } catch {
      // Fall back for browsers or contexts where Clipboard API access is denied.
    }
  }

  const textarea = document.createElement("textarea");
  textarea.value = value;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "fixed";
  textarea.style.opacity = "0";
  document.body.appendChild(textarea);
  textarea.select();
  const copied = document.execCommand("copy");
  textarea.remove();

  if (!copied) throw new Error("Copy failed");
}

export default function CopyCodeButton({
  code,
  className = "",
  stopPropagation = true,
}: CopyCodeButtonProps) {
  const value = String(code ?? "").trim();
  const [copied, setCopied] = useState(false);
  const resetTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (resetTimer.current) {
      clearTimeout(resetTimer.current);
    }
  }, []);

  const handleClick = async (event: MouseEvent<HTMLButtonElement>) => {
    if (stopPropagation) event.stopPropagation();
    if (!value) return;

    try {
      await copyText(value);
      setCopied(true);
      if (resetTimer.current) clearTimeout(resetTimer.current);
      resetTimer.current = setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const label = copied
    ? `Ο κωδικός ${value} αντιγράφηκε`
    : `Αντιγραφή κωδικού ${value}`;

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={!value}
      aria-label={label}
      title={copied ? "Αντιγράφηκε" : "Αντιγραφή κωδικού"}
      className={[
        "inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 disabled:opacity-40 print:hidden",
        copied
          ? "bg-success-500/10 text-success-700 dark:text-success-400"
          : "text-gray-500 enabled:hover:bg-brand-500/10 enabled:hover:text-brand-700 enabled:active:bg-brand-500/20 dark:text-gray-400 dark:enabled:hover:text-brand-300",
        className,
      ].join(" ")}
    >
      {copied ? (
        <Check className="h-3.5 w-3.5" aria-hidden="true" />
      ) : (
        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
      )}
    </button>
  );
}
