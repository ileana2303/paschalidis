"use client";

import type { ICustomerInfo } from "@/lib/interface";
import CustomerGroupBadge from "@/components/customer/customer-group-badge";
import HoverTooltip from "@/components/ui/hover-tooltip";
import { ChartColumn, Mail, MapPin, Receipt } from "@/lib/icons/lucide";
import { formatS1Amount, toS1Number } from "@/lib/customers/s1-values";

interface CustomerResultsProps {
    customers: ICustomerInfo[];
    onSelectCustomer: (customer: ICustomerInfo) => void;
    onOpenStatement?: (customer: ICustomerInfo) => void;
    onOpenSales?: (customer: ICustomerInfo) => void;
}

const ACTION_BUTTON =
    "grid h-8 w-8 place-items-center rounded-lg text-gray-500 transition hover:bg-brand-500 hover:text-white focus-visible:outline-2 focus-visible:outline-brand-500 dark:text-gray-400 dark:hover:bg-brand-500 dark:hover:text-white";

function clean(value: unknown) {
    return String(value ?? "").trim();
}

function Balance({ value }: { value: ICustomerInfo["YPOLOIPO"] }) {
    const raw = clean(value);
    const amount = toS1Number(raw);
    const tone =
        !raw || amount === 0
            ? "text-gray-500 dark:text-gray-400"
            : amount > 0
              ? "text-amber-700 dark:text-amber-300"
              : "text-emerald-700 dark:text-emerald-300";

    return (
        <span className="shrink-0 text-right">
            <span className="block text-[10px] font-medium uppercase tracking-wide text-gray-400 dark:text-gray-500">
                Υπόλοιπο
            </span>
            <span className={`block text-sm font-semibold tabular-nums ${tone}`}>
                {raw ? `${formatS1Amount(raw)} €` : "—"}
            </span>
        </span>
    );
}

function Meta({ label, value }: { label: string; value: string }) {
    return (
        <span className="whitespace-nowrap">
            {label} <span className="font-medium tabular-nums text-gray-700 dark:text-gray-300">{value || "—"}</span>
        </span>
    );
}

export default function CustomerResults({
    customers,
    onSelectCustomer,
    onOpenStatement,
    onOpenSales,
}: CustomerResultsProps) {
    const hasActions = Boolean(onOpenStatement || onOpenSales);

    return (
        <>
            {customers.map((customer) => {
                const email = clean(customer.EMAIL);
                const address = [clean(customer.MAIN_ADDRESS), clean(customer.MAIN_CITY)].filter(Boolean).join(", ");

                return (
                    <div
                        key={customer.TRDR}
                        className="flex w-full items-stretch rounded-xl border border-gray-200 bg-white shadow-sm transition-colors hover:border-brand-300 hover:bg-brand-50/40 dark:border-gray-800 dark:bg-white/[0.02] dark:hover:border-brand-500/30 dark:hover:bg-brand-500/5"
                    >
                        <button
                            type="button"
                            onClick={() => onSelectCustomer(customer)}
                            className="flex min-w-0 flex-1 items-center gap-4 px-4 py-3 text-left focus-visible:rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40"
                        >
                            <span className="min-w-0 flex-1">
                                <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                                    <span className="min-w-0 truncate text-sm font-semibold text-gray-900 dark:text-white/90">
                                        {customer.NAME}
                                    </span>
                                    <CustomerGroupBadge customer={customer} size="xs" className="max-w-full" />
                                </span>

                                <span className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-gray-500 dark:text-gray-400">
                                    <Meta label="Κωδ." value={clean(customer.CODE)} />
                                    <Meta label="ΑΦΜ" value={clean(customer.AFM)} />
                                    <Meta label="Υποκ/τα" value={clean(customer.NUMBER_OF_BRANCHES)} />
                                    <span className="whitespace-nowrap text-gray-400 dark:text-gray-500">
                                        TRDR {customer.TRDR}
                                    </span>
                                </span>

                                {(email || address) && (
                                    <span className="mt-1 flex min-w-0 flex-wrap gap-x-4 gap-y-0.5 text-xs text-gray-600 dark:text-gray-300">
                                        {email && (
                                            <span className="inline-flex min-w-0 max-w-full items-center gap-1" title={email}>
                                                <Mail className="h-3.5 w-3.5 shrink-0 text-gray-400" aria-hidden="true" />
                                                <span className="truncate">{email}</span>
                                            </span>
                                        )}
                                        {address && (
                                            <span className="inline-flex min-w-0 max-w-full items-center gap-1" title={address}>
                                                <MapPin className="h-3.5 w-3.5 shrink-0 text-gray-400" aria-hidden="true" />
                                                <span className="truncate">{address}</span>
                                            </span>
                                        )}
                                    </span>
                                )}
                            </span>

                            <Balance value={customer.YPOLOIPO} />
                        </button>

                        {hasActions && (
                            <div className="flex shrink-0 flex-col justify-center gap-1 border-l border-gray-100 px-1.5 dark:border-gray-800">
                                {onOpenSales && (
                                    <HoverTooltip content="Πωλήσεις πελάτη" className="inline-grid">
                                        <button
                                            type="button"
                                            onClick={() => onOpenSales(customer)}
                                            aria-label={`Προβολή πωλήσεων πελάτη ${customer.NAME}`}
                                            className={ACTION_BUTTON}
                                        >
                                            <ChartColumn className="h-4 w-4" />
                                        </button>
                                    </HoverTooltip>
                                )}
                                {onOpenStatement && (
                                    <HoverTooltip content="Καρτέλα πελάτη" className="inline-grid">
                                        <button
                                            type="button"
                                            onClick={() => onOpenStatement(customer)}
                                            aria-label={`Προβολή καρτέλας πελάτη ${customer.NAME}`}
                                            className={ACTION_BUTTON}
                                        >
                                            <Receipt className="h-4 w-4" />
                                        </button>
                                    </HoverTooltip>
                                )}
                            </div>
                        )}
                    </div>
                );
            })}
        </>
    );
}
