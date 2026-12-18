"use client";

import { useEffect, useRef, useState, type MouseEvent } from "react";
import { Check, Copy } from "@/lib/icons/lucide";

interface CopyCodeButtonProps {
  code: string | number | null | undefined;
  className?: string;
  stopPropagation?: boolean;
  variant?: "icon" | "text" | "badge";
  showConfirmation?: boolean;
  showTooltip?: boolean;
  wrap?: boolean;
  copyLabel?: string;
  copiedLabel?: string;
}

async function copyText(value: string, trigger: HTMLButtonElement) {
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
  const container = trigger.closest("dialog[open]") ?? document.body;
  container.appendChild(textarea);
  try {
    textarea.select();
    if (!document.execCommand("copy")) throw new Error("Copy failed");
  } finally {
    textarea.remove();
    trigger.focus({ preventScroll: true });
  }
}

export default function CopyCodeButton({
  code,
  className = "",
  stopPropagation = true,
  variant = "icon",
  showConfirmation = false,
  showTooltip = true,
  wrap = false,
  copyLabel,
  copiedLabel,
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
      await copyText(value, event.currentTarget);
      setCopied(true);
      if (resetTimer.current) clearTimeout(resetTimer.current);
      resetTimer.current = setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const label = copied ? copiedLabel ?? `Ο κωδικός ${value} αντιγράφηκε`
    : copyLabel ?? `Αντιγραφή κωδικού ${value}`;
  const isText = variant !== "icon";
  const isBadge = variant === "badge";
  const withTextConfirmation = isText && showConfirmation && !!value;

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        disabled={!value}
        aria-label={isText && !value ? undefined : label}
        title={showTooltip ? (isText ? (value ? label : undefined) : copied ? "Αντιγράφηκε" : "Αντιγραφή κωδικού") : undefined}
        dir={isBadge ? "ltr" : undefined}
        className={[
          "rounded-md transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500",
          isBadge
            ? `relative min-w-0 align-middle text-left font-mono text-base font-bold leading-tight tracking-wide enabled:cursor-pointer ${withTextConfirmation ? "inline-flex max-w-full items-center" : "truncate"}`
            : isText
            ? `min-w-0 text-left font-mono text-sm font-semibold leading-tight enabled:cursor-pointer enabled:hover:underline ${withTextConfirmation ? "inline-flex max-w-full items-start gap-1" : "truncate"}`
            : "inline-flex h-7 w-7 shrink-0 items-center justify-center disabled:opacity-40 print:hidden",
          copied
            ? "bg-success-500/10 text-success-700 dark:text-success-400"
            : isBadge
              ? "text-brand-600 enabled:hover:bg-brand-500/10 enabled:hover:text-brand-700 dark:text-brand-400 dark:enabled:hover:text-brand-300"
              : isText
              ? "text-gray-700 dark:text-gray-200"
              : "text-gray-500 enabled:hover:bg-brand-500/10 enabled:hover:text-brand-700 enabled:active:bg-brand-500/20 dark:text-gray-400 dark:enabled:hover:text-brand-300",
          className,
        ].join(" ")}
      >
        {isText ? (
          withTextConfirmation ? (
            <>
              <span className={`min-w-0 ${wrap
                ? "whitespace-normal [overflow-wrap:anywhere]"
                : isBadge
                  ? "overflow-hidden text-ellipsis whitespace-nowrap"
                  : "line-clamp-2 break-all"
              }`}>{value}</span>
              {isBadge ? (
                <Copy
                  className={`pointer-events-none absolute -right-1.5 top-0 h-3 w-3 -translate-y-1/2 transition-opacity dark:bg-gray-900 dark:ring-gray-900 ${copied ? "opacity-100" : "opacity-0"}`}
                  aria-hidden="true"
                />
              ) : (
                <Copy className={`mt-px h-3 w-3 shrink-0 ${copied ? "" : "invisible"}`} aria-hidden="true" />
              )}
            </>
          ) : value || "—"
        ) : copied ? (
          <Check className="h-3.5 w-3.5" aria-hidden="true" />
        ) : (
          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
        )}
      </button>
      {withTextConfirmation && <span role="status" className="sr-only">{copied ? label : ""}</span>}
    </>
  );
}
