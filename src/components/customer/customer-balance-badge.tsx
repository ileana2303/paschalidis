import { Banknote } from "@/lib/icons/lucide";
import type { ICustomerInfo } from "@/lib/interface";

export default function CustomerBalanceBadge({
    balance,
}: {
    balance: ICustomerInfo["YPOLOIPO"];
}) {
    const label = `Υπόλοιπο: ${String(balance ?? "").trim() || "—"}`;

    return (
        <span
            title={label}
            className="inline-flex min-w-0 max-w-full items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-medium tabular-nums text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-200"
        >
            <Banknote className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="min-w-0 truncate">{label}</span>
        </span>
    );
}
