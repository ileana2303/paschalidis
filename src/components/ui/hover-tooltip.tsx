"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";

interface HoverTooltipProps {
  content: string | undefined;
  children: ReactNode;
  className?: string;
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

export default function HoverTooltip({
  content,
  children,
  className = "",
}: HoverTooltipProps) {
  const anchorRef = useRef<HTMLDivElement>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState({ top: 0, left: 0 });
  const trimmedContent = content?.trim() ?? "";

  const updatePosition = useCallback(() => {
    const anchor = anchorRef.current;
    const tooltip = tooltipRef.current;

    if (!anchor) return;

    const anchorRect = anchor.getBoundingClientRect();
    const tooltipWidth = tooltip?.offsetWidth ?? 280;
    const tooltipHeight = tooltip?.offsetHeight ?? 48;
    const margin = 8;
    const gap = 6;

    let top = anchorRect.bottom + gap;
    if (top + tooltipHeight > window.innerHeight - margin) {
      top = anchorRect.top - tooltipHeight - gap;
    }

    const left = clamp(
      anchorRect.left,
      margin,
      window.innerWidth - tooltipWidth - margin
    );

    setPosition({ top, left });
  }, []);

  const show = useCallback(() => {
    if (!trimmedContent) return;
    setOpen(true);
  }, [trimmedContent]);

  const hide = useCallback(() => {
    setOpen(false);
  }, []);

  useEffect(() => {
    if (!open) return;

    updatePosition();

    const handleReposition = () => updatePosition();
    window.addEventListener("scroll", handleReposition, true);
    window.addEventListener("resize", handleReposition);

    return () => {
      window.removeEventListener("scroll", handleReposition, true);
      window.removeEventListener("resize", handleReposition);
    };
  }, [open, trimmedContent, updatePosition]);

  useLayoutEffect(() => {
    if (open) {
      updatePosition();
    }
  }, [open, updatePosition]);

  return (
    <>
      <div
        ref={anchorRef}
        className={className}
        onMouseEnter={show}
        onMouseLeave={hide}
        onFocus={show}
        onBlur={hide}
      >
        {children}
      </div>
      {open && trimmedContent && typeof document !== "undefined"
        ? createPortal(
            <div
              ref={tooltipRef}
              role="tooltip"
              className="pointer-events-none fixed z-[10000] max-w-[min(20rem,calc(100vw-1rem))] rounded-lg border border-gray-200 bg-white px-2.5 py-2 text-left shadow-lg dark:border-gray-700 dark:bg-gray-900"
              style={{ top: position.top, left: position.left }}
            >
              {trimmedContent.split("\n").map((line, index) => (
                <p
                  key={`${index}-${line}`}
                  className={
                    index === 0
                      ? "text-xs font-semibold leading-snug text-gray-900 dark:text-white"
                      : "mt-1 text-[10px] leading-snug text-gray-600 dark:text-gray-300"
                  }
                >
                  {line}
                </p>
              ))}
            </div>,
            document.body
          )
        : null}
    </>
  );
}