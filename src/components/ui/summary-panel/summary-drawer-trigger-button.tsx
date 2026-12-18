"use client";

import type { LucideIcon } from "@/lib/icons/lucide";
import { ShoppingCart } from "@/lib/icons/lucide";

interface SummaryDrawerTriggerButtonProps {
    label?: string;
    onClick: () => void;
    className?: string;
    icon?: LucideIcon;
}

export default function SummaryDrawerTriggerButton({
    label = "Εμφάνιση καλαθιού",
    onClick,
    className = "",
    icon: Icon = ShoppingCart,
}: SummaryDrawerTriggerButtonProps) {
    return (
        <button
            type="button"
            onClick={onClick}
            aria-label={label}
            className={`inline-flex shrink-0 items-center gap-2 rounded-full border border-brand-500 bg-brand-500 px-4 py-2 text-sm font-semibold text-white shadow-md ring-2 ring-brand-500/20 transition hover:bg-brand-600 hover:shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 dark:border-brand-400 dark:bg-brand-500 dark:ring-brand-400/25 dark:hover:bg-brand-600 ${className}`}
        >
            <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="max-w-[12rem] truncate sm:max-w-none">{label}</span>
        </button>
    );
}