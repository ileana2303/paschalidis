"use client";

import { type ReactNode, useEffect, useId, useRef } from "react";
import { X } from "@/lib/icons/lucide";
import type { ICustomerInfo } from "@/lib/interface";

interface CustomerDrawerProps {
    customer: ICustomerInfo;
    title: string;
    icon: ReactNode;
    onClose: () => void;
    children: ReactNode;
}

/** Right-side modal drawer shared by the customer statement and sales screens. */
export default function CustomerDrawer({
    customer,
    title,
    icon,
    onClose,
    children,
}: CustomerDrawerProps) {
    const drawerRef = useRef<HTMLDialogElement>(null);
    const titleId = useId();

    useEffect(() => {
        const drawer = drawerRef.current;
        if (!drawer) return;

        const previousOverflow = document.body.style.overflow;
        drawer.showModal();
        document.body.style.overflow = "hidden";

        return () => {
            drawer.close();
            document.body.style.overflow = previousOverflow;
        };
    }, []);

    return (
        <dialog
            ref={drawerRef}
            aria-labelledby={titleId}
            onCancel={(event) => {
                event.preventDefault();
                onClose();
            }}
            onClick={(event) => {
                if (event.target === event.currentTarget) onClose();
            }}
            className="fixed inset-y-0 right-0 left-auto m-0 h-dvh max-h-none w-[96vw] max-w-[76rem] flex-col overflow-hidden border-l border-gray-200 bg-white p-0 text-gray-900 shadow-2xl backdrop:bg-gray-950/35 open:flex sm:w-[88vw] lg:w-[70vw] dark:border-gray-800 dark:bg-gray-900 dark:text-white"
        >
            <header className="flex shrink-0 items-start justify-between gap-3 border-b border-gray-200 px-4 py-4 dark:border-gray-800 sm:px-6">
                <div className="min-w-0">
                    <div className="flex items-center gap-2">
                        <span className="shrink-0 text-brand-500 [&>svg]:h-5 [&>svg]:w-5">{icon}</span>
                        <h2 id={titleId} className="text-xl font-semibold text-gray-900 dark:text-white sm:text-2xl">
                            {title}
                        </h2>
                    </div>
                    <p className="mt-1 truncate text-xs text-gray-500 dark:text-gray-400">
                        {customer.NAME} · Κωδικός {customer.CODE} · TRDR {customer.TRDR}
                    </p>
                </div>
                <button
                    type="button"
                    onClick={onClose}
                    aria-label={`Κλείσιμο: ${title}`}
                    className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-gray-100 text-gray-500 hover:bg-gray-200 hover:text-gray-800 focus-visible:outline-2 focus-visible:outline-brand-500 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700"
                >
                    <X className="h-5 w-5" aria-hidden="true" />
                </button>
            </header>
            {children}
        </dialog>
    );
}
