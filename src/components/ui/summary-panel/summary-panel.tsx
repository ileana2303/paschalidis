import Link from "next/link";
import { useEffect, useId, useRef, type ReactNode } from "react";
import { useCartSplitLayout } from "@/context/CartSplitLayoutContext";
import {
    Loader2,
    PanelRightClose,
    PanelRightOpen,
    X,
} from "@/lib/icons/lucide";

export const SUMMARY_PANEL_XL_WIDTH_CLASS_NAME =
    "xl:basis-[25%] xl:min-w-[272px]";
export const SUMMARY_PANEL_FHD_WIDTH_CLASS_NAME =
    "fhd:basis-[25%] fhd:min-w-[272px]";
export const SUMMARY_PANEL_2XL_WIDTH_CLASS_NAME =
    "2xl:basis-[25%] 2xl:min-w-[272px]";

/** Wider docked column for ενδοδιακίνηση summary (long routes, basket ids). */
export const SUMMARY_PANEL_ENDO_WIDTH_CLASS_NAME =
    "xl:basis-[42%] xl:min-w-[20rem] fhd:basis-[40%] fhd:min-w-[22rem] 2xl:basis-[38%] 2xl:min-w-[26rem]";

const SUMMARY_PANEL_ENDO_DRAWER_WIDTH_CLASS =
    "w-[min(42rem,100vw)]";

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
    /** Replaces the default docked aside width (25%). */
    panelWidthClassName?: string;
    panelClassName?: string;
    contentClassName?: string;
    fitContentWhenStacked?: boolean;
    wideLayoutBreakpoint?: "xl" | "2xl";
    /** Below 1080p-class widths (≤1920px), open as a right-side drawer instead of in-flow layout. */
    drawerBelowFullHd?: boolean;
    /** Use with `drawerBelowFullHd` for a wider drawer (e.g. endo summary). */
    wideDrawer?: boolean;
    /** Hide the default floating open button; use an external trigger (e.g. in the results toolbar). */
    suppressDrawerCollapsedTrigger?: boolean;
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
                "mt-5 rounded-2xl p-4 text-sm",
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
    collapsedLabel = "Εμφάνιση καλαθιού",
    collapseTitle = "Απόκρυψη καλαθιού",
    asideClassName = "",
    panelWidthClassName,
    panelClassName = "bg-white",
    contentClassName = "",
    fitContentWhenStacked = false,
    wideLayoutBreakpoint = "xl",
    drawerBelowFullHd = false,
    wideDrawer = false,
    suppressDrawerCollapsedTrigger = false,
}: SummaryPanelProps) {
    const usesExtraWideLayout = wideLayoutBreakpoint === "2xl";
    const { isDockedSummary: isDockedCartSplit } = useCartSplitLayout();
    const isDockedSummaryLayout = drawerBelowFullHd
        ? isDockedCartSplit
        : true;
    const useDrawerLayout = drawerBelowFullHd && !isDockedSummaryLayout;
    const drawerRef = useRef<HTMLDialogElement>(null);
    const drawerTitleId = useId();
    const usesContainerDockedWidths = drawerBelowFullHd && isDockedSummaryLayout;
    const dockedLayoutPrefix = usesExtraWideLayout ? "2xl" : "xl";

    useEffect(() => {
        if (!useDrawerLayout || collapsed) {
            drawerRef.current?.close();
            return;
        }

        const drawer = drawerRef.current;
        if (!drawer) return;

        const previousOverflow = document.body.style.overflow;
        drawer.showModal();
        document.body.style.overflow = "hidden";

        return () => {
            drawer.close();
            document.body.style.overflow = previousOverflow;
        };
    }, [collapsed, useDrawerLayout]);

    if (useDrawerLayout && collapsible && collapsed) {
        if (suppressDrawerCollapsedTrigger) {
            return null;
        }

        return (
            <aside className={asideClassName}>
                <button
                    type="button"
                    onClick={onToggleCollapse}
                    aria-label={collapsedLabel}
                    className="inline-flex items-center gap-2.5 rounded-full border border-brand-500 bg-brand-500 px-5 py-3 text-sm font-semibold text-white shadow-lg ring-2 ring-brand-500/25 transition hover:bg-brand-600 hover:shadow-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 dark:border-brand-400 dark:bg-brand-500 dark:ring-brand-400/30 dark:hover:bg-brand-600"
                >
                    <span className="max-w-[12rem] truncate sm:max-w-none">{collapsedLabel}</span>
                </button>
            </aside>
        );
    }

    if (drawerBelowFullHd && isDockedSummaryLayout && collapsible && collapsed) {
        return (
            <aside className={["flex min-w-0 shrink-0", asideClassName].join(" ")}>
                <button
                    type="button"
                    onClick={onToggleCollapse}
                    title={collapsedLabel}
                    aria-label={collapsedLabel}
                    className="mt-6 flex size-8 items-center justify-center self-start rounded-full border border-gray-200 bg-white text-gray-500 shadow-sm transition hover:bg-gray-50 hover:text-gray-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-400 dark:hover:bg-gray-700 dark:hover:text-gray-200"
                >
                    <PanelRightOpen className="size-4" aria-hidden="true" />
                </button>
            </aside>
        );
    }

    const heading = (
        <>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand-500 [overflow-wrap:anywhere] sm:tracking-[0.24em]">
                {label}
            </p>
            <h3 className="mt-2 min-w-0 text-lg font-semibold leading-snug text-gray-800 [overflow-wrap:anywhere] transition group-hover/link:text-brand-500 dark:text-white/90 dark:group-hover/link:text-brand-400">
                {title}
            </h3>
        </>
    );
    const showDrawerCollapseControl =
        useDrawerLayout && collapsible && onToggleCollapse;
    const showDockedCollapseControl =
        drawerBelowFullHd && isDockedSummaryLayout && collapsible && onToggleCollapse;
    const hasHeaderActions =
        actions || showDrawerCollapseControl || showDockedCollapseControl;
    const defaultDockedWidthClassName = drawerBelowFullHd
        ? "h-full min-h-0 w-full min-w-0"
        : usesExtraWideLayout
            ? SUMMARY_PANEL_2XL_WIDTH_CLASS_NAME
            : SUMMARY_PANEL_XL_WIDTH_CLASS_NAME;
    const dockedWidthClassName = panelWidthClassName ?? defaultDockedWidthClassName;
    const drawerWidthClassName = wideDrawer
        ? SUMMARY_PANEL_ENDO_DRAWER_WIDTH_CLASS
        : "w-[min(35rem,100vw)]";
    const dockedMinHeightResetClass = usesContainerDockedWidths
        ? "min-h-0"
        : dockedLayoutPrefix === "2xl"
            ? "2xl:min-h-0"
            : "xl:min-h-0";
    const dockedHeightFullClass = usesContainerDockedWidths
        ? "h-full"
        : dockedLayoutPrefix === "2xl"
            ? "2xl:h-full"
            : "xl:h-full";
    const dockedContentScrollClass = usesContainerDockedWidths
        ? "overflow-y-visible flex-1 overflow-y-auto"
        : dockedLayoutPrefix === "2xl"
            ? "overflow-y-visible 2xl:flex-1 2xl:overflow-y-auto"
            : "overflow-y-visible xl:flex-1 xl:overflow-y-auto";
    const panelCard = (
        <div
            className={`flex min-w-0 max-w-full flex-col overflow-hidden rounded-2xl border border-gray-200 ${fitContentWhenStacked
                ? useDrawerLayout
                    ? "h-full min-h-0"
                    : dockedHeightFullClass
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
                            {(showDrawerCollapseControl || showDockedCollapseControl) && (
                                <button
                                    type="button"
                                    onClick={onToggleCollapse}
                                    title={collapseTitle}
                                    aria-label={collapseTitle}
                                    className={`${useDrawerLayout || showDockedCollapseControl ? "flex" : "hidden"} size-8 items-center justify-center rounded-full text-gray-400 transition hover:bg-gray-100 hover:text-gray-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 dark:hover:bg-gray-800 dark:hover:text-gray-200`}
                                >
                                    {useDrawerLayout ? (
                                        <X className="size-4" aria-hidden="true" />
                                    ) : (
                                        <PanelRightClose className="size-4" aria-hidden="true" />
                                    )}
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
                        ? useDrawerLayout
                            ? "min-h-0 flex-1 overflow-y-auto"
                            : dockedContentScrollClass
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
    );

    if (useDrawerLayout && collapsible && !collapsed) {
        return (
            <dialog
                ref={drawerRef}
                aria-labelledby={drawerTitleId}
                onCancel={(event) => {
                    event.preventDefault();
                    onToggleCollapse?.();
                }}
                onClick={(event) => {
                    if (event.target === event.currentTarget) {
                        onToggleCollapse?.();
                    }
                }}
                className={`fixed inset-y-0 right-0 left-auto z-[100] m-0 hidden h-dvh max-h-none max-w-none flex-col overflow-hidden border-l border-gray-200 bg-white p-0 text-gray-900 shadow-2xl backdrop:bg-transparent open:flex motion-safe:animate-[summary-drawer-in_220ms_ease-out] dark:border-gray-800 dark:bg-gray-900 dark:text-white ${drawerWidthClassName}`}
            >
                <div id={drawerTitleId} className="sr-only">
                    {label}
                </div>
                {panelCard}
            </dialog>
        );
    }

    if (useDrawerLayout) {
        return null;
    }

    return (
        <aside
            className={[
                `min-h-[280px] min-w-0 max-w-full w-full ${dockedMinHeightResetClass} ${dockedWidthClassName}`,
                asideClassName,
            ].join(" ")}
        >
            {panelCard}
        </aside>
    );
}
