"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Search, X } from "@/lib/icons/lucide";

type ParentOption = { code: string; label: string };

type PermissionParentComboboxProps = {
    id: string;
    options: ParentOption[];
    value: string;
    onChange: (value: string) => void;
};

function normalizeSearch(text: string) {
    return text.normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase("el").replace(/ς/g, "σ");
}

export default function PermissionParentCombobox({ id, options, value, onChange }: PermissionParentComboboxProps) {
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState("");
    const [activeIndex, setActiveIndex] = useState(0);
    const triggerRef = useRef<HTMLButtonElement>(null);
    const searchRef = useRef<HTMLInputElement>(null);
    const listRef = useRef<HTMLUListElement>(null);
    const activeOptionRef = useRef<HTMLLIElement>(null);
    const listId = `${id}-options`;
    const searchTerm = normalizeSearch(query.trim());
    const filtered = searchTerm ? options.filter(({ code, label }) =>
        normalizeSearch(label).includes(searchTerm) || normalizeSearch(code).includes(searchTerm)
    ) : options;
    const selectedLabel = options.find((option) => option.code === value)?.label;

    useEffect(() => {
        if (open) searchRef.current?.focus();
    }, [open]);

    useEffect(() => {
        const list = listRef.current;
        const active = activeOptionRef.current;
        if (!open || !list || !active) return;
        const bounds = list.getBoundingClientRect();
        const option = active.getBoundingClientRect();
        if (option.top < bounds.top) list.scrollTop += option.top - bounds.top;
        else if (option.bottom > bounds.bottom) list.scrollTop += option.bottom - bounds.bottom;
    }, [open, activeIndex, searchTerm]);

    function openPicker() {
        setQuery("");
        setActiveIndex(Math.max(0, options.findIndex((option) => option.code === value)));
        setOpen(true);
    }

    function closePicker() {
        setOpen(false);
        triggerRef.current?.focus();
    }

    function choose(code: string) {
        onChange(code);
        closePicker();
    }

    return (
        <div
            className="overflow-hidden rounded-lg border border-gray-300 bg-white transition focus-within:border-brand-400 dark:border-gray-700 dark:bg-gray-900"
            onBlur={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
            }}
            onKeyDown={(event) => {
                if (open && event.key === "Escape") {
                    event.preventDefault();
                    event.stopPropagation();
                    closePicker();
                }
            }}
        >
            <button
                ref={triggerRef}
                id={id}
                type="button"
                aria-haspopup="listbox"
                aria-expanded={open}
                aria-controls={open ? listId : undefined}
                onClick={() => open ? closePicker() : openPicker()}
                onKeyDown={(event) => {
                    if (!open && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
                        event.preventDefault();
                        openPicker();
                    }
                }}
                className="flex min-h-11 w-full items-center gap-2 px-3 py-2 text-left text-sm text-gray-800 outline-none transition hover:bg-gray-50 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-400 dark:text-white/90 dark:hover:bg-gray-800/50"
            >
                <span className="min-w-0 flex-1 truncate">
                    {value ? (selectedLabel && selectedLabel !== value ? `${selectedLabel} (${value})` : value) : "Επιλέξτε γονέα"}
                </span>
                <ChevronDown aria-hidden="true" className={`size-4 shrink-0 text-gray-500 transition-transform ${open ? "rotate-180" : ""}`} />
            </button>
            {open && (
                <div>
                    <div className="relative border-y border-gray-100 bg-gray-50/70 dark:border-gray-800 dark:bg-gray-800/35">
                        <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-gray-400" />
                        <input
                            ref={searchRef}
                            type="text"
                            role="combobox"
                            aria-label="Αναζήτηση γονέα"
                            aria-expanded="true"
                            aria-controls={listId}
                            aria-autocomplete="list"
                            aria-activedescendant={filtered[activeIndex] ? `${listId}-${activeIndex}` : undefined}
                            value={query}
                            autoComplete="off"
                            placeholder="Αναζήτηση…"
                            onChange={(event) => {
                                setQuery(event.target.value);
                                setActiveIndex(0);
                            }}
                            onKeyDown={(event) => {
                                if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                                    event.preventDefault();
                                    if (filtered.length > 0) {
                                        const step = event.key === "ArrowDown" ? 1 : -1;
                                        setActiveIndex((index) => (index + step + filtered.length) % filtered.length);
                                    }
                                } else if (event.key === "Enter" && filtered[activeIndex]) {
                                    event.preventDefault();
                                    choose(filtered[activeIndex].code);
                                }
                            }}
                            className="h-9 w-full border-0 bg-transparent pr-9 pl-8 text-sm text-gray-800 outline-none focus:ring-0 dark:text-white"
                        />
                        {query && (
                            <button
                                type="button"
                                aria-label="Καθαρισμός αναζήτησης γονέα"
                                onClick={() => {
                                    setQuery("");
                                    setActiveIndex(0);
                                    searchRef.current?.focus();
                                }}
                                className="absolute top-1/2 right-2 flex size-7 -translate-y-1/2 items-center justify-center rounded text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800"
                            >
                                <X aria-hidden="true" className="size-4" />
                            </button>
                        )}
                    </div>
                    <ul ref={listRef} id={listId} role="listbox" aria-label="Διαθέσιμοι γονείς" className="max-h-[min(14rem,32dvh)] overflow-y-auto overscroll-contain p-1">
                        {filtered.map(({ code, label }, index) => (
                            <li
                                key={code}
                                ref={index === activeIndex ? activeOptionRef : undefined}
                                id={`${listId}-${index}`}
                                role="option"
                                aria-selected={code === value}
                                onMouseDown={(event) => event.preventDefault()}
                                onClick={() => choose(code)}
                                className={`flex cursor-pointer items-center justify-between gap-2 rounded-md px-2 py-1.5 text-sm text-gray-800 hover:bg-gray-100 dark:text-gray-200 dark:hover:bg-gray-800 ${index === activeIndex ? "bg-brand-50 dark:bg-brand-500/10" : ""}`}
                            >
                                <span className="flex min-w-0 flex-wrap items-baseline gap-x-2">
                                    <span className="break-words">{label}</span>
                                    {label !== code && <span className="break-all text-xs text-gray-500 dark:text-gray-400">({code})</span>}
                                </span>
                                {code === value && <Check aria-hidden="true" className="size-4 shrink-0 text-brand-600 dark:text-brand-400" />}
                            </li>
                        ))}
                    </ul>
                    {filtered.length === 0 && <p role="status" className="px-3 pb-4 pt-2 text-center text-sm text-gray-500 dark:text-gray-400">Δεν βρέθηκε γονέας.</p>}
                </div>
            )}
        </div>
    );
}
