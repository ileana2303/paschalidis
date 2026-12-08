import Link from "next/link";
import type { ReactNode } from "react";
import {
    Loader2,
    PanelRightClose,
    PanelRightOpen,
} from "@/lib/icons/lucide";

export const SUMMARY_PANEL_XL_WIDTH_CLASS_NAME =
    "xl:basis-[25%] xl:min-w-[272px]";
export const SUMMARY_PANEL_2XL_WIDTH_CLASS_NAME =
    "2xl:basis-[25%] 2xl:min-w-[272px]";

export interface SummaryPanelProps {
    label: ReactNode;
    title: ReactNode;
    href?: string;
    actions?: ReactNode;
    children?: ReactNode;
    footer?: ReactNode;
    loading?: boolean;
    error?: ReactNode;
    successMessage?: ReactNode;
    collapsible?: boolean;
    collapsed?: boolean;
    onToggleCollapse?: () => void;
    collapsedLabel?: string;
    collapseTitle?: string;
    asideClassName?: string;
    panelClassName?: string;
    contentClassName?: string;
    fitContentWhenStacked?: boolean;
    wideLayoutBreakpoint?: "xl" | "2xl";
}

type SummaryPanelMessageTone = "error" | "success" | "warning" | "info";

interface SummaryPanelMessageProps {
    tone: SummaryPanelMessageTone;
    children: ReactNode;
    className?: string;
}

function getMessageClassName(tone: SummaryPanelMessageTone) {
    if (tone === "error") {
        return "border-red-200 bg-red-50 text-red-600 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-400";
    }

    if (tone === "success") {
        return "border-green-200 bg-green-50 text-green-700 dark:border-green-500/30 dark:bg-green-500/10 dark:text-green-400";
    }

    if (tone === "warning") {
        return "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-400";
    }

    return "border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-500/30 dark:bg-blue-500/10 dark:text-blue-400";
}

export function SummaryPanelMessage({
    tone,
    children,
    className = "",
}: SummaryPanelMessageProps) {
    if (children == null || children === false) {
        return null;
    }

    return (
        <div
            className={[
                "mt-5 rounded-2xl border p-4 text-sm",
                getMessageClassName(tone),
                className,
            ].join(" ")}
        >
            {children}
        </div>
    );
}

export default function SummaryPanel({
    label,
    title,
    href,
    actions,
    children,
    footer,
    loading = false,
    error,
    successMessage,
    collapsible = false,
    collapsed = false,
    onToggleCollapse,
    collapsedLabel = "Εμφάνιση σύνοψης",
    collapseTitle = "Απόκρυψη σύνοψης",
    asideClassName = "",
    panelClassName = "bg-white",
    contentClassName = "",
    fitContentWhenStacked = false,
    wideLayoutBreakpoint = "xl",
}: SummaryPanelProps) {
    const usesExtraWideLayout = wideLayoutBreakpoint === "2xl";

    if (collapsible && collapsed) {
        const wideRailOnlyClass = usesExtraWideLayout
            ? "hidden min-w-0 shrink-0 2xl:flex"
            : "hidden min-w-0 shrink-0 xl:flex";
        const stackedExpandClass = usesExtraWideLayout
            ? "flex w-full 2xl:hidden"
            : "flex w-full xl:hidden";

        return (
            <>
                <aside className={[stackedExpandClass, asideClassName].join(" ")}>
                    <button
                        type="button"
                        onClick={onToggleCollapse}
                        aria-label={collapsedLabel}
                        className="flex w-full items-center justify-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm font-medium text-gray-700 shadow-sm transition hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200 dark:hover:bg-gray-700"
                    >
                        <PanelRightOpen className="h-4 w-4 shrink-0" />
                        {collapsedLabel}
                    </button>
                </aside>
                <aside className={[wideRailOnlyClass, asideClassName].join(" ")}>
                    <button
                        type="button"
                        onClick={onToggleCollapse}
                        aria-label={collapsedLabel}
                        className="mt-6 flex h-8 w-8 items-center justify-center self-start rounded-full border border-gray-200 bg-white text-gray-500 shadow-sm transition hover:bg-gray-50 hover:text-gray-700 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-400 dark:hover:bg-gray-700 dark:hover:text-gray-200"
                    >
                        <PanelRightOpen className="h-4 w-4" />
                    </button>
                </aside>
            </>
        );
    }

    const heading = (
        <>
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-brand-500">
                {label}
            </p>
            <h3 className="mt-2 min-w-0 text-lg font-semibold text-gray-800 transition group-hover/link:text-brand-500 dark:text-white/90 dark:group-hover/link:text-brand-400">
                {title}
            </h3>
        </>
    );
    const hasHeaderActions = actions || (collapsible && onToggleCollapse);

    return (
        <aside
            className={[
                usesExtraWideLayout
                    ? `min-h-[280px] min-w-0 max-w-full w-full 2xl:min-h-0 ${SUMMARY_PANEL_2XL_WIDTH_CLASS_NAME}`
                    : `min-h-[280px] min-w-0 max-w-full w-full xl:min-h-0 ${SUMMARY_PANEL_XL_WIDTH_CLASS_NAME}`,
                asideClassName,
            ].join(" ")}
        >
            <div
                className={`flex min-w-0 max-w-full flex-col overflow-hidden rounded-2xl border border-gray-200 ${fitContentWhenStacked
                    ? usesExtraWideLayout
                        ? "2xl:h-full"
                        : "xl:h-full"
                    : "h-full"
                    } ${panelClassName} dark:border-gray-800 dark:bg-white/[0.03]`}
            >
                <div className="shrink-0 border-b border-gray-100 px-5 py-5 dark:border-gray-800">
                    <div className="flex min-w-0 items-start justify-between gap-3">
                        {href ? (
                            <Link href={href} className="group/link min-w-0">
                                {heading}
                            </Link>
                        ) : (
                            <div className="min-w-0">{heading}</div>
                        )}

                        {hasHeaderActions && (
                            <div className="flex shrink-0 items-center gap-1">
                                {actions}
                                {collapsible && onToggleCollapse && (
                                    <button
                                        type="button"
                                        onClick={onToggleCollapse}
                                        title={collapseTitle}
                                        aria-label={collapseTitle}
                                        className={`${usesExtraWideLayout ? "2xl:flex" : "xl:flex"} hidden h-8 w-8 items-center justify-center rounded-full text-gray-400 transition hover:bg-gray-100 hover:text-gray-600 dark:hover:bg-gray-800 dark:hover:text-gray-200`}
                                    >
                                        <PanelRightClose className="h-4 w-4" />
                                    </button>
                                )}
                            </div>
                        )}
                    </div>
                </div>

                <div
                    className={[
                        "min-w-0 overflow-x-hidden px-5 py-5",
                        fitContentWhenStacked
                            ? usesExtraWideLayout
                                ? "overflow-y-visible 2xl:flex-1 2xl:overflow-y-auto"
                                : "overflow-y-visible xl:flex-1 xl:overflow-y-auto"
                            : "flex-1 overflow-y-auto",
                        contentClassName,
                    ].join(" ")}
                >
                    {error && <SummaryPanelMessage tone="error">{error}</SummaryPanelMessage>}
                    {successMessage && (
                        <SummaryPanelMessage tone="success">
                            {successMessage}
                        </SummaryPanelMessage>
                    )}
                    {loading && (
                        <div className="mt-5 flex items-center justify-center py-8">
                            <Loader2 className="h-6 w-6 animate-spin text-brand-500" />
                        </div>
                    )}
                    {children}
                </div>

                {footer && (
                    <div className="min-w-0 shrink-0 border-t border-gray-100 px-5 py-5 dark:border-gray-800">
                        {footer}
                    </div>
                )}
            </div>
        </aside>
    );
}
