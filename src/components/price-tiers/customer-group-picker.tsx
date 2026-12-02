"use client";

import { type KeyboardEvent, useEffect, useId, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, RefreshCw, Search, UsersRound, X } from "@/lib/icons/lucide";
import type { PriceTierCustomerGroup } from "@/lib/price-tiers/types";

interface CustomerGroupPickerProps {
    groups: PriceTierCustomerGroup[];
    availableGroupIds: ReadonlySet<string>;
    selectedGroupId: string | null;
    isLoading: boolean;
    isFetching: boolean;
    error?: Error | null;
    onSelect: (groupId: string) => void;
    onRetry: () => void;
}

function groupLabel(group: PriceTierCustomerGroup) {
    return group.name ? `${group.code} — ${group.name}` : group.code;
}

/** Lowercase + strip Greek/Latin accents so "αθηνα" matches "Αθήνα". */
function normalize(value: string) {
    return value.normalize("NFD").replace(/[̀-ͯ]/g, "").toLocaleLowerCase("el");
}

export default function CustomerGroupPicker({
    groups,
    availableGroupIds,
    selectedGroupId,
    isLoading,
    isFetching,
    error,
    onSelect,
    onRetry,
}: CustomerGroupPickerProps) {
    const listboxId = useId();
    const containerRef = useRef<HTMLDivElement>(null);
    const searchRef = useRef<HTMLInputElement>(null);
    const listRef = useRef<HTMLUListElement>(null);
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState("");
    const [activeIndex, setActiveIndex] = useState(0);

    const selectedGroup = groups.find((group) => group.trdpGroup === selectedGroupId);

    const filteredGroups = useMemo(() => {
        const needle = normalize(query.trim());
        if (!needle) return groups;
        return groups.filter((group) =>
            normalize(`${group.code} ${group.name}`).includes(needle)
        );
    }, [groups, query]);

    const closeMenu = () => {
        setOpen(false);
        setQuery("");
    };

    const openMenu = () => {
        const selectedIndex = groups.findIndex((group) => group.trdpGroup === selectedGroupId);
        setActiveIndex(Math.max(selectedIndex, 0));
        setOpen(true);
    };

    const choose = (group: PriceTierCustomerGroup) => {
        if (!availableGroupIds.has(group.trdpGroup)) return;
        onSelect(group.trdpGroup);
        closeMenu();
    };

    useEffect(() => {
        if (!open) return;
        searchRef.current?.focus();

        const handleClickOutside = (event: MouseEvent) => {
            if (!containerRef.current?.contains(event.target as Node)) closeMenu();
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, [open]);

    // Keep the highlighted option in view while navigating with the keyboard.
    useEffect(() => {
        if (!open) return;
        listRef.current
            ?.querySelector<HTMLElement>(`[data-index="${activeIndex}"]`)
            ?.scrollIntoView({ block: "nearest" });
    }, [activeIndex, open]);

    const moveActive = (step: 1 | -1) => {
        if (filteredGroups.length === 0) return;
        setActiveIndex((index) => {
            let next = index;
            for (let i = 0; i < filteredGroups.length; i += 1) {
                next = (next + step + filteredGroups.length) % filteredGroups.length;
                if (availableGroupIds.has(filteredGroups[next].trdpGroup)) return next;
            }
            return index;
        });
    };

    const handleSearchKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
        switch (event.key) {
            case "ArrowDown":
                event.preventDefault();
                moveActive(1);
                break;
            case "ArrowUp":
                event.preventDefault();
                moveActive(-1);
                break;
            case "Enter": {
                event.preventDefault();
                const group = filteredGroups[activeIndex];
                if (group) choose(group);
                break;
            }
            case "Escape":
                event.preventDefault();
                closeMenu();
                break;
            case "Tab":
                closeMenu();
                break;
        }
    };

    return (
        <section className="border-b border-gray-100 bg-gray-50/60 px-3 py-4 sm:px-5 dark:border-gray-800 dark:bg-white/[0.015]">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between lg:gap-6">
                <div>
                    <h3 className="flex items-center gap-2 text-sm font-semibold text-gray-900 dark:text-white">
                        <UsersRound className="size-4 text-brand-500" aria-hidden="true" />
                        Εργασία ανά ομάδα πελατών
                    </h3>
                    <p className="mt-1 text-xs leading-5 text-gray-500 dark:text-gray-400">
                        Επιλέξτε ομάδα για γρήγορη επεξεργασία των βαθμίδων ανά είδος.
                    </p>
                </div>

                {error ? (
                    <div className="flex items-center justify-between gap-3 rounded-xl border border-error-200 bg-error-50 px-3 py-2.5 text-sm text-error-700 lg:w-[26rem] dark:border-error-500/20 dark:bg-error-500/10 dark:text-error-300">
                        <span>{error.message || "Αποτυχία φόρτωσης των ομάδων πελατών."}</span>
                        <button
                            type="button"
                            onClick={onRetry}
                            disabled={isFetching}
                            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition hover:bg-error-100 disabled:opacity-60 dark:hover:bg-error-500/20"
                        >
                            <RefreshCw
                                className={["size-3.5", isFetching ? "animate-spin" : ""].join(" ")}
                                aria-hidden="true"
                            />
                            Επανάληψη
                        </button>
                    </div>
                ) : isLoading ? (
                    <span
                        className="h-11 w-full animate-pulse rounded-lg bg-gray-200 lg:w-[26rem] dark:bg-gray-800"
                        aria-label="Φόρτωση ομάδων πελατών"
                    />
                ) : groups.length === 0 ? (
                    <span className="text-xs text-gray-500 dark:text-gray-400">
                        Δεν βρέθηκαν ενεργές ομάδες πελατών.
                    </span>
                ) : (
                    <div ref={containerRef} className="relative w-full lg:w-[26rem]">
                        <button
                            type="button"
                            aria-haspopup="listbox"
                            aria-expanded={open}
                            aria-controls={listboxId}
                            aria-label="Επιλογή ομάδας πελατών"
                            onClick={() => (open ? closeMenu() : openMenu())}
                            onKeyDown={(event) => {
                                if (!open && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
                                    event.preventDefault();
                                    openMenu();
                                }
                            }}
                            className={[
                                "flex h-11 w-full items-center gap-2 rounded-lg border bg-white px-3 text-left text-sm shadow-theme-xs transition dark:bg-gray-900",
                                open
                                    ? "border-brand-300 ring-3 ring-brand-500/10 dark:border-brand-800"
                                    : "border-gray-300 hover:border-gray-400 dark:border-gray-700 dark:hover:border-gray-600",
                            ].join(" ")}
                        >
                            {selectedGroup ? (
                                <span className="flex min-w-0 flex-1 items-center gap-2">
                                    <span className="shrink-0 rounded-md bg-brand-50 px-1.5 py-0.5 text-xs font-bold tabular-nums text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">
                                        {selectedGroup.code}
                                    </span>
                                    <span className="truncate text-gray-800 dark:text-white/90">
                                        {selectedGroup.name || selectedGroup.code}
                                    </span>
                                </span>
                            ) : (
                                <span className="flex-1 text-gray-400">Επιλέξτε ομάδα πελατών…</span>
                            )}
                            <ChevronDown
                                className={["size-4 shrink-0 text-gray-500 transition-transform", open ? "rotate-180" : ""].join(" ")}
                                aria-hidden="true"
                            />
                        </button>

                        {open && (
                            <div className="absolute right-0 left-0 z-40 mt-2 overflow-hidden rounded-xl border border-gray-200 bg-white shadow-theme-lg dark:border-gray-800 dark:bg-gray-dark">
                                <div className="relative border-b border-gray-100 p-2 dark:border-gray-800">
                                    <Search
                                        className="pointer-events-none absolute top-1/2 left-4.5 size-4 -translate-y-1/2 text-gray-400"
                                        aria-hidden="true"
                                    />
                                    <input
                                        ref={searchRef}
                                        type="text"
                                        role="combobox"
                                        aria-expanded={open}
                                        aria-controls={listboxId}
                                        aria-autocomplete="list"
                                        aria-activedescendant={
                                            filteredGroups[activeIndex]
                                                ? `${listboxId}-${filteredGroups[activeIndex].trdpGroup}`
                                                : undefined
                                        }
                                        value={query}
                                        onChange={(event) => {
                                            setQuery(event.target.value);
                                            setActiveIndex(0);
                                        }}
                                        onKeyDown={handleSearchKeyDown}
                                        placeholder="Αναζήτηση κωδικού ή ονόματος…"
                                        className="h-9 w-full rounded-lg border border-gray-200 bg-transparent pr-8 pl-8 text-sm text-gray-800 outline-none placeholder:text-gray-400 focus:border-brand-300 dark:border-gray-700 dark:text-white/90"
                                    />
                                    {query && (
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setQuery("");
                                                setActiveIndex(0);
                                                searchRef.current?.focus();
                                            }}
                                            aria-label="Καθαρισμός αναζήτησης"
                                            className="absolute top-1/2 right-4 -translate-y-1/2 rounded p-0.5 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200"
                                        >
                                            <X className="size-3.5" aria-hidden="true" />
                                        </button>
                                    )}
                                </div>

                                <ul
                                    ref={listRef}
                                    id={listboxId}
                                    role="listbox"
                                    aria-label="Ομάδες πελατών"
                                    className="max-h-72 overflow-y-auto p-1"
                                >
                                    {filteredGroups.map((group, index) => {
                                        const selected = group.trdpGroup === selectedGroupId;
                                        const available = availableGroupIds.has(group.trdpGroup);
                                        const active = index === activeIndex;

                                        return (
                                            <li
                                                key={group.trdpGroup}
                                                id={`${listboxId}-${group.trdpGroup}`}
                                                data-index={index}
                                                role="option"
                                                aria-selected={selected}
                                                aria-disabled={!available}
                                                title={available ? groupLabel(group) : `${groupLabel(group)} · Χωρίς διαθέσιμες βαθμίδες`}
                                                onMouseEnter={() => available && setActiveIndex(index)}
                                                onMouseDown={(event) => event.preventDefault()}
                                                onClick={() => choose(group)}
                                                className={[
                                                    "flex items-center gap-2 rounded-lg px-2.5 py-2 text-sm",
                                                    available ? "cursor-pointer" : "cursor-not-allowed opacity-45",
                                                    active && available ? "bg-gray-100 dark:bg-white/5" : "",
                                                ].join(" ")}
                                            >
                                                <span
                                                    className={[
                                                        "shrink-0 rounded-md px-1.5 py-0.5 text-xs font-bold tabular-nums",
                                                        selected
                                                            ? "bg-brand-500 text-white"
                                                            : "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300",
                                                    ].join(" ")}
                                                >
                                                    {group.code}
                                                </span>
                                                <span className="min-w-0 flex-1 truncate text-gray-700 dark:text-gray-300">
                                                    {group.name}
                                                </span>
                                                {!available && (
                                                    <span className="shrink-0 text-[11px] text-gray-400">
                                                        χωρίς βαθμίδες
                                                    </span>
                                                )}
                                                {selected && (
                                                    <Check className="size-4 shrink-0 text-brand-500" aria-hidden="true" />
                                                )}
                                            </li>
                                        );
                                    })}

                                    {filteredGroups.length === 0 && (
                                        <li className="px-3 py-6 text-center text-xs text-gray-500 dark:text-gray-400">
                                            Καμία ομάδα δεν ταιριάζει με «{query}».
                                        </li>
                                    )}
                                </ul>

                                <div className="border-t border-gray-100 px-3 py-1.5 text-[11px] text-gray-400 dark:border-gray-800">
                                    {filteredGroups.length} από {groups.length} ομάδες
                                </div>
                            </div>
                        )}
                    </div>
                )}
            </div>

            {selectedGroup && (
                <div className="mt-3 rounded-xl border border-brand-100 bg-brand-50/70 px-3 py-2 text-xs leading-5 text-brand-800 dark:border-brand-500/20 dark:bg-brand-500/10 dark:text-brand-200">
                    Εμφανίζονται οι βαθμίδες της ομάδας <strong>{groupLabel(selectedGroup)}</strong> για
                    όλες τις ομάδες ειδών. Επιλέξτε βαθμίδα σε κάθε γραμμή· η αλλαγή αποθηκεύεται
                    αυτόματα.
                </div>
            )}
        </section>
    );
}
