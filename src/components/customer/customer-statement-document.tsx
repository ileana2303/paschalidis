"use client";

import { useCustomerStatementDocumentQuery } from "@/hooks/queries/useCustomerQueries";
import { AlertCircle, Loader2 } from "@/lib/icons/lucide";
import {
    formatS1Amount,
    formatS1AmountOrBlank,
    formatS1Date,
    formatS1Quantity,
} from "@/lib/customers/s1-values";

interface CustomerStatementDocumentProps {
    findoc: string;
    trdr: string;
}

const HEAD_CELL =
    "px-3 py-2 text-[10px] font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400";
const CELL = "px-3 py-1.5 text-xs text-gray-700 dark:text-gray-200";

/** Invoice/order lines of a statement movement, shown inline under the row. */
export default function CustomerStatementDocument({ findoc, trdr }: CustomerStatementDocumentProps) {
    const document = useCustomerStatementDocumentQuery(findoc, trdr);

    if (document.isPending) {
        return (
            <div className="flex items-center gap-2 px-4 py-4 text-xs text-gray-500 dark:text-gray-400">
                <Loader2 className="h-4 w-4 animate-spin text-brand-500" />
                Φόρτωση παραστατικού…
            </div>
        );
    }

    if (document.error || !document.data?.header) {
        return (
            <div className="flex items-center gap-2 px-4 py-4 text-xs text-error-600">
                <AlertCircle className="h-4 w-4" />
                {document.error?.message ?? "Δεν βρέθηκε το παραστατικό."}
                <button
                    type="button"
                    onClick={() => void document.refetch()}
                    className="ml-2 font-semibold text-brand-600 hover:underline dark:text-brand-400"
                >
                    Δοκιμή ξανά
                </button>
            </div>
        );
    }

    const { header, lines } = document.data;
    const meta = [formatS1Date(header.trnDate), header.payment, header.branch].filter(Boolean);

    return (
        <div className="border-l-4 border-brand-400 bg-white px-4 py-3 dark:bg-gray-950">
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <span className="text-sm font-semibold text-gray-900 dark:text-white">
                    {header.series || "Παραστατικό"} {header.fincode}
                </span>
                <span className="text-xs text-gray-500 dark:text-gray-400">{meta.join(" · ")}</span>
            </div>
            {header.comments && (
                <p className="mt-1 whitespace-normal text-xs text-gray-600 dark:text-gray-300">{header.comments}</p>
            )}

            <div className="mt-2 overflow-x-auto rounded-lg border border-gray-200 dark:border-gray-800">
                <table className="min-w-full whitespace-nowrap text-left">
                    <thead className="bg-gray-50 dark:bg-white/[0.03]">
                        <tr>
                            <th className={HEAD_CELL}>Κωδικός</th>
                            <th className={HEAD_CELL}>Περιγραφή</th>
                            <th className={`${HEAD_CELL} text-right`}>Ποσότητα</th>
                            <th className={`${HEAD_CELL} text-right`}>Τιμή</th>
                            <th className={`${HEAD_CELL} text-right`}>Έκπτ. %</th>
                            <th className={`${HEAD_CELL} text-right`}>Αξία</th>
                        </tr>
                    </thead>
                    <tbody>
                        {lines.length === 0 ? (
                            <tr>
                                <td colSpan={6} className={`${CELL} py-3 text-center text-gray-500`}>
                                    Το παραστατικό δεν έχει γραμμές.
                                </td>
                            </tr>
                        ) : (
                            lines.map((line) => (
                                <tr key={line.lineNumber || line.mtrl} className="border-t border-gray-100 dark:border-gray-800">
                                    <td className={`${CELL} font-medium`}>{line.code}</td>
                                    <td className={`${CELL} max-w-96 truncate`} title={line.comment || line.description}>
                                        {line.description}
                                        {line.comment && (
                                            <span className="ml-2 text-gray-400 dark:text-gray-500">({line.comment})</span>
                                        )}
                                    </td>
                                    <td className={`${CELL} text-right tabular-nums`}>{formatS1Quantity(line.quantity)}</td>
                                    <td className={`${CELL} text-right tabular-nums`}>{formatS1Amount(line.price)}</td>
                                    <td className={`${CELL} text-right tabular-nums`}>{formatS1AmountOrBlank(line.discountPercent)}</td>
                                    <td className={`${CELL} text-right font-medium tabular-nums`}>{formatS1Amount(line.lineValue)}</td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </div>

            <dl className="mt-2 flex flex-wrap justify-end gap-x-6 gap-y-1 text-xs">
                <div className="flex gap-2">
                    <dt className="text-gray-500 dark:text-gray-400">Καθαρή αξία</dt>
                    <dd className="font-medium tabular-nums text-gray-800 dark:text-gray-200">{formatS1Amount(header.netAmount)}</dd>
                </div>
                <div className="flex gap-2">
                    <dt className="text-gray-500 dark:text-gray-400">ΦΠΑ</dt>
                    <dd className="font-medium tabular-nums text-gray-800 dark:text-gray-200">{formatS1Amount(header.vatAmount)}</dd>
                </div>
                <div className="flex gap-2">
                    <dt className="font-semibold text-gray-700 dark:text-gray-200">Σύνολο</dt>
                    <dd className="font-bold tabular-nums text-gray-900 dark:text-white">{formatS1Amount(header.totalAmount)}</dd>
                </div>
            </dl>
        </div>
    );
}
