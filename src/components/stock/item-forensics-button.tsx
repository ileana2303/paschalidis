import type { ReactNode } from "react";
import ItemCodeBadge from "@/components/ui/item-code-badge";
import { ChartColumn } from "@/lib/icons/lucide";

interface ItemForensicsButtonProps {
  code: string;
  onClick: () => void;
  children?: ReactNode;
  wrapCode?: boolean;
  className?: string;
}

export default function ItemForensicsButton({
  code,
  onClick,
  children,
  wrapCode = false,
  className = "",
}: ItemForensicsButtonProps) {
  return (
    <span className={`inline-flex min-w-0 max-w-full flex-col items-start gap-1.5 align-middle ${className}`}>
      <span className="inline-flex min-w-0 max-w-full items-center gap-1.5">
        <ItemCodeBadge code={code} wrap={wrapCode} />
        <button
          type="button"
          onClick={onClick}
          className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded text-gray-500 transition-colors hover:bg-brand-500/10 hover:text-brand-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 dark:text-gray-400 dark:hover:text-brand-300"
          aria-label={`Προβολή ιστορικού πωλήσεων για τον κωδικό ${code || "—"}`}
          title="Προβολή ιστορικού πωλήσεων"
        >
          <ChartColumn className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </span>
      {children}
    </span>
  );
}
