interface ItemCodeBadgeProps {
  code: string | number | null | undefined;
  className?: string;
  showTooltip?: boolean;
  wrap?: boolean;
}

export default function ItemCodeBadge({
  code,
  className = "",
  showTooltip = true,
  wrap = false,
}: ItemCodeBadgeProps) {
  const value = String(code ?? "").trim() || "—";

  return (
    <span
      title={showTooltip ? `Κωδικός είδους: ${value}` : undefined}
      aria-label={`Κωδικός είδους: ${value}`}
      dir="ltr"
      className={[
        "inline-flex min-w-0 max-w-full select-text items-center text-left font-mono text-base font-bold leading-tight tracking-wide text-brand-600 dark:text-brand-400",
        className,
      ].join(" ")}
    >
      <span className={wrap ? "min-w-0 whitespace-normal [overflow-wrap:anywhere]" : "overflow-hidden text-ellipsis whitespace-nowrap"}>
        {value}
      </span>
    </span>
  );
}
