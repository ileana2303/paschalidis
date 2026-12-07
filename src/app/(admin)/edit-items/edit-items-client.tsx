"use client";

import ItemCodeBadge from "@/components/ui/item-code-badge";
import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import flatpickr from "flatpickr";
import type { Instance as FlatpickrInstance } from "flatpickr/dist/types/instance";
import PageBreadcrumb from "@/components/template-components/common/PageBreadCrumb";
import SearchBar from "@/components/search/search-bar";
import { AlertCircle, Calendar, Check, Loader2 } from "@/lib/icons/lucide";
import { Modal } from "@/components/ui/modal";
import { getKnownBranchName } from "@/lib/auth/branches";
import { getBranchColor } from "@/lib/branch-colors";
import toast from "react-hot-toast";
import {
    useFetchEditableItemMutation,
    useSearchItemsMutation,
    useUpdateEditableItemMutation,
} from "@/hooks/queries/useApiMutations";
import type { IItem, ItemEditFields, ItemEditValue } from "@/lib/interface";
import { useEditItemsSearchStore } from "@/stores/editItemsSearchStore";
import CopyCodeButton from "@/components/ui/copy-code-button";
import { parseSoftOneNumber } from "@/lib/utils/number";
import {
    applyItemWholesalePrice,
    DISABLED_ITEM_FIELDS,
    EDIT_ITEM_CATALOG_PRICE_ROWS,
    formatSoftOneDate,
    getEmptyItemExtraFields,
    getItemBasePriceRatio,
    isItemComputedPriceField,
    isItemSalePriceField,
    normalizeItemExtra,
    parseSoftOneDate,
    toItemEditInputValue,
} from "@/lib/utils/edit-items";

const EDITABLE_FIELDS = [
    { name: "CODE", label: "Κωδικός" },
    { name: "CODE2", label: "Κωδικός 2" },
    { name: "MTRUNIT1", label: "Μονάδα μέτρησης" },
    { name: "NAME", label: "Περιγραφή" },
    { name: "PRICEW", label: "Τιμή χονδρικής (€)" },
    { name: "PRICER", label: "Τιμή λιανικής (€)" },
    { name: "MTRMANFCTR", label: "Κατασκευαστής" },
    { name: "VARCHAR1", label: "VARCHAR1" },
    { name: "VARCHAR2", label: "VARCHAR2" },
    { name: "VARCHAR3", label: "VARCHAR3" },
    { name: "BOOL03", label: "BOOL03" },
] as const;

const ITEEXTRA_FIELD_NAMES = [
    "VARCHAR01",
    "VARCHAR02",
    "VARCHAR03",
    "BOOL03",
    "DATE03",
] as const;

const BOOL03_OPTIONS = [
    { value: "1", label: "ΝΑΙ" },
    { value: "0", label: "ΟΧΙ" },
] as const;

const INPUT_CLASS_NAME =
    "h-8 w-full min-w-0 rounded-md border border-gray-300 bg-white px-2 text-sm text-gray-800 outline-none transition focus:border-brand-400 focus:ring-2 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:text-white";

const FIELD_LABEL_CLASS_NAME = "text-xs font-medium text-gray-600 dark:text-gray-300";
const READONLY_VALUE_CLASS_NAME = "break-words text-sm font-medium text-gray-900 dark:text-white";

const PRICE_GROUPS = [
    "Τιμή πώλησης (€)",
    "Υπολογισμός βάσει κόφτη (€)",
    "Τιμή βάσει SUFFIX (€)",
];
const SALE_MARKUP_COLUMNS = ["Markup βάσει κόφτη", "Markup βάσει suffix"];
const PRICE_TABLE_CELL_CLASS_NAME = "py-1 pl-2 pr-1 text-left";

const STOCK_ROWS = [
    { branch: "1000", stock: "YP1000", reserved: "RES1000", transfer: "END1000" },
    { branch: "1006", stock: "YP1006", reserved: "RES1006", transfer: "END1006" },
    { branch: "1007", stock: "YP1007", reserved: "RES1007", transfer: "END1007" },
] as const;

function displayValue(value: ItemEditValue | undefined) {
    return toItemEditInputValue(value ?? null).trim() || "—";
}

const priceRatioFormatter = new Intl.NumberFormat("el-GR", {
    style: "percent",
    maximumFractionDigits: 2,
    signDisplay: "negative",
});

function BasePriceValue({
    price,
    cost,
}: {
    price?: ItemEditValue;
    cost?: ItemEditValue;
}) {
    const ratio = getItemBasePriceRatio(price, cost);
    const value = ratio === null ? "—" : priceRatioFormatter.format(ratio);
    const isTooLow = ratio !== null && 0.05 - ratio > Number.EPSILON;
    const warning = "Πολύ χαμηλή Μ.Κ (%) (κάτω από 5%)";

    return (
        <span
            title={isTooLow ? warning : undefined}
            className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-semibold tabular-nums ${isTooLow
                ? "bg-red-700/90 text-white dark:bg-red-500/45 dark:text-red-50"
                : "bg-violet-700/90 text-white dark:bg-violet-500/45 dark:text-violet-50"
                }`}
        >
            {isTooLow && <AlertCircle aria-hidden="true" className="h-3 w-3 shrink-0" />}
            <span className="sr-only">Μ.Κ (%): </span>{value}
            {isTooLow && <span className="sr-only">. {warning}</span>}
        </span>
    );
}

function SaleMarkupValue({
    price,
    referencePrice,
}: {
    price?: ItemEditValue;
    referencePrice?: ItemEditValue;
}) {
    const ratio = getItemBasePriceRatio(price, referencePrice);
    const color = ratio === null || ratio === 0
        ? "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-200"
        : ratio > 0
          ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/25 dark:text-emerald-200"
          : "bg-red-100 text-red-800 dark:bg-red-500/25 dark:text-red-200";

    return (
        <span className={`inline-flex whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-semibold tabular-nums ${color}`}>
            {ratio === null ? "—" : priceRatioFormatter.format(ratio)}
        </span>
    );
}

function Date03Picker({
    value,
    onChange,
}: {
    value: string;
    onChange: (nextValue: string) => void;
}) {
    const inputRef = useRef<HTMLInputElement>(null);
    const pickerRef = useRef<FlatpickrInstance | null>(null);

    useEffect(() => {
        if (!inputRef.current) {
            return;
        }

        const picker = flatpickr(inputRef.current, {
            dateFormat: "Y-m-d",
            allowInput: false,
            disableMobile: true,
            maxDate: "today",
            defaultDate: parseSoftOneDate(value),
            onReady: (_selectedDates, _dateStr, instance) => {
                const calendarContainer = instance.calendarContainer as
                    | HTMLDivElement
                    | undefined;
                if (calendarContainer) {
                    calendarContainer.style.zIndex = "100001";
                }
            },
            onChange: (selectedDates) => {
                const selected = selectedDates[0];
                onChange(selected ? formatSoftOneDate(selected) : "");
            },
        });
        const instance = Array.isArray(picker) ? picker[0] : picker;
        pickerRef.current = instance ?? null;

        return () => {
            if (instance && typeof instance.destroy === "function") {
                instance.destroy();
            }
            if (pickerRef.current === instance) {
                pickerRef.current = null;
            }
        };
        // Initialize once; sync later via setDate.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => {
        const picker = pickerRef.current;
        if (
            !picker ||
            typeof picker.setDate !== "function" ||
            typeof picker.clear !== "function"
        ) {
            return;
        }

        const parsed = parseSoftOneDate(value);
        if (parsed) {
            picker.setDate(parsed, false);
        } else {
            picker.clear(false);
        }
    }, [value]);

    return (
        <div className="relative">
            <input
                ref={inputRef}
                id="edit-item-check-date"
                type="text"
                readOnly
                placeholder="Επιλέξτε ημερομηνία"
                className={`${INPUT_CLASS_NAME} cursor-pointer pr-10`}
            />
            <Calendar className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
        </div>
    );
}

export default function EditItemsClient() {
    const searchKey = useEditItemsSearchStore((state) => state.searchKey);
    const setSearchKey = useEditItemsSearchStore((state) => state.setSearchKey);
    const searchResults = useEditItemsSearchStore((state) => state.searchResults);
    const setSearchResults = useEditItemsSearchStore(
        (state) => state.setSearchResults
    );
    const hasSearched = useEditItemsSearchStore((state) => state.hasSearched);
    const setHasSearched = useEditItemsSearchStore((state) => state.setHasSearched);
    const clearSearchState = useEditItemsSearchStore((state) => state.clearState);
    // Every visit starts with an empty search (no previous results).
    useLayoutEffect(() => {
        clearSearchState();
        return clearSearchState;
    }, [clearSearchState]);
    const [selectedItem, setSelectedItem] = useState<IItem | null>(null);
    const [loadedKey, setLoadedKey] = useState("");
    const [originalFields, setOriginalFields] = useState<ItemEditFields>({});
    const [fields, setFields] = useState<ItemEditFields>({});
    const [originalItemExtra, setOriginalItemExtra] = useState<ItemEditFields>(
        getEmptyItemExtraFields
    );
    const [itemExtra, setItemExtra] = useState<ItemEditFields>(getEmptyItemExtraFields);
    const pricesBeforeWholesaleEditRef = useRef<ItemEditFields | null>(null);
    const loadRequestIdRef = useRef(0);
    const { mutateAsync: searchItemsRequest, isPending: searchingItems } =
        useSearchItemsMutation();
    const { mutateAsync: fetchEditableItem, isPending: loadingItem } =
        useFetchEditableItemMutation();
    const { mutateAsync: updateEditableItem, isPending: saving } =
        useUpdateEditableItemMutation();

    const hasChanges = useMemo(
        () =>
            JSON.stringify(fields) !== JSON.stringify(originalFields) ||
            JSON.stringify(itemExtra) !== JSON.stringify(originalItemExtra),
        [fields, itemExtra, originalFields, originalItemExtra]
    );

    const searchItems = async () => {
        const search = searchKey.trim();
        if (!search || searchingItems) return;

        loadRequestIdRef.current += 1;
        setHasSearched(true);
        setSearchResults([]);
        setSelectedItem(null);
        setLoadedKey("");
        setOriginalFields({});
        setFields({});
        setOriginalItemExtra(getEmptyItemExtraFields());
        setItemExtra(getEmptyItemExtraFields());

        try {
            const data = await searchItemsRequest(search);

            if (!data.success) {
                throw new Error(data.message || "Η αναζήτηση δεν ολοκληρώθηκε.");
            }

            setSearchResults(data.rows);
        } catch (requestError) {
            setSearchResults([]);
            const message =
                requestError instanceof Error
                    ? requestError.message
                    : "Η αναζήτηση δεν είναι διαθέσιμη προσωρινά.";
            toast.error(message);
        }
    };

    const loadItem = async (key: string, searchItem: IItem) => {
        const normalizedKey = String(key ?? "").trim();
        if (!normalizedKey) return;

        const requestId = ++loadRequestIdRef.current;

        try {
            const data = await fetchEditableItem(normalizedKey);
            const item = data.item;

            if (!item) {
                throw new Error("Το προϊόν δεν περιέχει επεξεργάσιμα στοιχεία.");
            }

            if (requestId !== loadRequestIdRef.current) {
                return;
            }

            const nextItemExtra = normalizeItemExtra(data.itemExtra);
            const nextFields: ItemEditFields = {
                ...item,
                PRICEW: searchItem.PRICE_WHOLE ?? item.PRICEW ?? "",
                PRICER: item.PRICER ?? searchItem.PRICE_RETAIL ?? "",
            };
            for (const { sale, computed } of EDIT_ITEM_CATALOG_PRICE_ROWS) {
                nextFields[sale] = item[sale] ?? searchItem[sale] ?? "";
                nextFields[computed] = searchItem[computed] ?? item[computed] ?? null;
            }

            setLoadedKey(data.key || normalizedKey);
            setOriginalFields(nextFields);
            setFields(nextFields);
            setOriginalItemExtra(nextItemExtra);
            setItemExtra(nextItemExtra);
        } catch (requestError) {
            if (requestId !== loadRequestIdRef.current) {
                return;
            }

            setSelectedItem(null);
            const message =
                requestError instanceof Error
                    ? requestError.message
                    : "Η φόρτωση του είδους δεν είναι διαθέσιμη προσωρινά.";
            toast.error(message);
        }
    };

    const handleItemSelect = (item: IItem) => {
        const normalizedKey = String(item.MTRL ?? "").trim();
        if (!normalizedKey) {
            toast.error("Το είδος δεν περιέχει έγκυρο KEY.");
            return;
        }

        pricesBeforeWholesaleEditRef.current = null;
        setLoadedKey("");
        setOriginalFields({});
        setFields({});
        setOriginalItemExtra(getEmptyItemExtraFields());
        setItemExtra(getEmptyItemExtraFields());
        setSelectedItem(item);
        void loadItem(normalizedKey, item);
    };

    const updateField = (name: string, nextValue: string) => {
        if (name === "PRICEW") {
            // Compare against the same prices while the user is still typing.
            const pricesBeforeEdit = pricesBeforeWholesaleEditRef.current ?? fields;
            pricesBeforeWholesaleEditRef.current = pricesBeforeEdit;
            setFields((current) => applyItemWholesalePrice(current, nextValue, pricesBeforeEdit));
        } else {
            setFields((current) => ({ ...current, [name]: nextValue }));
        }
    };

    const updateItemExtraField = (name: string, nextValue: string) => {
        setItemExtra((current) => ({ ...current, [name]: nextValue }));
    };

    const standCost = selectedItem?.STANDCOST ?? fields.STANDCOST;
    const costAmount = parseSoftOneNumber(standCost);
    const wholesaleAmount = parseSoftOneNumber(fields.PRICEW);
    const originalWholesaleAmount = parseSoftOneNumber(originalFields.PRICEW);
    const retailAmount = parseSoftOneNumber(fields.PRICER);
    const wholesaleLimitsExceeded = wholesaleAmount !== null && wholesaleAmount !== originalWholesaleAmount
        ? [
            ...(costAmount !== null && wholesaleAmount > costAmount ? ["την τιμή βάσης"] : []),
            ...(retailAmount !== null && wholesaleAmount > retailAmount ? ["την τιμή λιανική"] : []),
        ]
        : [];
    const wholesaleWarningId = wholesaleLimitsExceeded.length > 0
        ? "edit-item-wholesale-warning"
        : undefined;

    const renderField = (
        name: string,
        { withBasePrice = false, className = "", descriptionId }: {
            withBasePrice?: boolean;
            className?: string;
            descriptionId?: string;
        } = {}
    ) => {
        const field = EDITABLE_FIELDS.find((candidate) => candidate.name === name);

        if (!field || !Object.prototype.hasOwnProperty.call(fields, name)) {
            return null;
        }

        const isDisabled = DISABLED_ITEM_FIELDS.has(name);
        const fieldValue = toItemEditInputValue(fields[name]);

        return (
            <div key={name} className={`min-w-0 ${withBasePrice ? "grid items-end gap-x-2 gap-y-1 sm:grid-cols-[minmax(0,1fr)_auto]" : ""} ${className}`}>
                <div className="min-w-0 space-y-1">
                    <label htmlFor={isDisabled ? undefined : `edit-item-${name}`} className={`block ${FIELD_LABEL_CLASS_NAME}`}>
                        {field.label}
                    </label>
                    {isDisabled ? (
                        <p className={READONLY_VALUE_CLASS_NAME}>{fieldValue || "—"}</p>
                    ) : (
                        <input
                            id={`edit-item-${name}`}
                            type="text"
                            aria-describedby={descriptionId}
                            inputMode={withBasePrice ? "decimal" : undefined}
                            value={fieldValue}
                            onChange={(event) => updateField(name, event.target.value)}
                            onBlur={name === "PRICEW" ? () => {
                                pricesBeforeWholesaleEditRef.current = null;
                            } : undefined}
                            className={`${INPUT_CLASS_NAME}${withBasePrice ? " font-semibold tabular-nums" : ""}`}
                        />
                    )}
                </div>
                {withBasePrice && (
                    <div className="space-y-1">
                        <p aria-hidden="true" className={`whitespace-nowrap ${FIELD_LABEL_CLASS_NAME}`}>Μ.Κ (%)</p>
                        <div className="flex items-center sm:min-h-8">
                            <BasePriceValue price={fields[name]} cost={standCost} />
                        </div>
                    </div>
                )}
            </div>
        );
    };

    const saveItem = async () => {
        if (!loadedKey || !hasChanges || saving) return;
        const requestId = loadRequestIdRef.current;

        try {
            const changedFields = Object.fromEntries(
                Object.entries(fields).filter(
                    ([name, fieldValue]) =>
                        (isItemComputedPriceField(name) ||
                            (!DISABLED_ITEM_FIELDS.has(name) &&
                                (isItemSalePriceField(name) ||
                                    EDITABLE_FIELDS.some((field) => field.name === name)))) &&
                        (!(name in originalFields) ||
                            fieldValue !== originalFields[name])
                )
            );
            const changedItemExtra = Object.fromEntries(
                Object.entries(itemExtra).filter(([name, fieldValue]) => {
                    if (
                        !ITEEXTRA_FIELD_NAMES.includes(
                            name as (typeof ITEEXTRA_FIELD_NAMES)[number]
                        )
                    ) {
                        return false;
                    }

                    return (
                        !(name in originalItemExtra) ||
                        fieldValue !== originalItemExtra[name]
                    );
                })
            );

            const payload: {
                key: string;
                fields?: ItemEditFields;
                itemExtra?: ItemEditFields;
            } = { key: loadedKey };

            if (Object.keys(changedFields).length > 0) {
                payload.fields = changedFields;
            }

            if (Object.keys(changedItemExtra).length > 0) {
                payload.itemExtra = {
                    ...changedItemExtra,
                    ...(itemExtra.LINENUM != null
                        ? { LINENUM: itemExtra.LINENUM }
                        : {}),
                    ...(itemExtra.MTRL != null ? { MTRL: itemExtra.MTRL } : {}),
                };
            }

            const data = await updateEditableItem(payload);

            if (requestId === loadRequestIdRef.current) {
                setOriginalFields(fields);
                setOriginalItemExtra(itemExtra);
            }
            const message = data.message || "Το προϊόν ενημερώθηκε επιτυχώς.";
            toast.success(message);
        } catch (requestError) {
            const message =
                requestError instanceof Error
                    ? requestError.message
                    : "Η αποθήκευση δεν είναι διαθέσιμη προσωρινά.";
            toast.error(message);
        }
    };

    const clearSearch = () => {
        loadRequestIdRef.current += 1;
        clearSearchState();
        setSelectedItem(null);
        setLoadedKey("");
        setOriginalFields({});
        setFields({});
        setOriginalItemExtra(getEmptyItemExtraFields());
        setItemExtra(getEmptyItemExtraFields());
    };

    return (
        <div className="mx-auto w-full max-w-6xl">
            <PageBreadcrumb pageTitle="Επεξεργασία Ειδών" />

            <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/3">
                <header className="border-b border-gray-100 p-5 dark:border-gray-800 sm:p-7">
                    <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-brand-600">
                        SoftOne ITEM
                    </p>
                    <h2 className="text-xl font-semibold text-gray-900 dark:text-white">
                        Αναζήτηση είδους
                    </h2>
                    <p className="mt-1 text-sm text-gray-500">
                        Αναζητήστε με κωδικό, όνομα ή περιγραφή και επιλέξτε το είδος για επεξεργασία.
                    </p>
                    <SearchBar
                        value={searchKey}
                        onChange={setSearchKey}
                        onSearch={() => void searchItems()}
                        onClear={clearSearch}
                        placeholder="Κωδικός ανταλλακτικού, όνομα, περιγραφή..."
                        loading={searchingItems}
                        clearOnFocus={false}
                        containerClassName="mt-5 max-w-2xl"
                    />
                </header>

                <div className="p-5 sm:p-7">
                    {searchResults.length > 0 && (
                        <div className="space-y-2">
                            <p className="text-sm font-medium text-gray-700 dark:text-gray-200">
                                Επιλέξτε είδος για επεξεργασία
                            </p>
                            <div
                                className="hidden gap-4 px-4 text-xs font-medium text-gray-500 sm:grid sm:grid-cols-[11rem_minmax(0,1fr)_11rem]"
                                aria-hidden
                            >
                                <span>Κωδικός</span>
                                <span>Περιγραφή</span>
                                <span className="text-right">Κωδικός 2</span>
                            </div>
                            {searchResults.map((item) => (
                                <div
                                    key={item.MTRL}
                                    onClick={() => handleItemSelect(item)}
                                    onKeyDown={(event) => {
                                        if (event.key === "Enter" || event.key === " ") {
                                            event.preventDefault();
                                            handleItemSelect(item);
                                        }
                                    }}
                                    role="button"
                                    tabIndex={0}
                                    className="grid w-full gap-2 rounded-xl border border-gray-200 p-4 text-left transition hover:border-brand-300 hover:bg-brand-50/40 dark:border-gray-800 dark:hover:border-brand-800 dark:hover:bg-brand-950/20 sm:grid-cols-[11rem_minmax(0,1fr)_11rem] sm:items-start sm:gap-4"
                                >
                                    <div className="min-w-0">
                                        <p className="text-xs text-gray-500 sm:hidden">Κωδικός</p>
                                        <div className="flex min-w-0 items-center gap-1.5">
                                            <ItemCodeBadge code={item.ITEM_CODE} wrap />
                                            <CopyCodeButton code={item.ITEM_CODE} className="h-6 w-6" />
                                        </div>
                                    </div>
                                    <div className="min-w-0">
                                        <p className="text-xs text-gray-500 sm:hidden">Περιγραφή</p>
                                        <p className="font-medium text-gray-800 dark:text-gray-100">
                                            {item.ITEM_DESCR || "—"}
                                        </p>
                                    </div>
                                    <div className="min-w-0 sm:text-right">
                                        <p className="text-xs text-gray-500 sm:hidden">Κωδικός 2</p>
                                        <ItemCodeBadge code={item.ITEM_CODE2} wrap />
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}

                    {searchingItems ? (
                        <div className="flex min-h-72 flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-gray-200 px-6 text-center text-sm text-gray-500 dark:border-gray-800">
                            <Loader2 className="h-7 w-7 animate-spin text-brand-500" />
                            Αναζήτηση ειδών…
                        </div>
                    ) : searchResults.length === 0 && !selectedItem && (
                        <div className="flex min-h-72 items-center justify-center rounded-xl border border-dashed border-gray-200 px-6 text-center text-sm text-gray-500 dark:border-gray-800">
                            {hasSearched
                                ? "Δεν βρέθηκαν είδη για την αναζήτησή σας."
                                : "Αναζητήστε ένα είδος για να εμφανιστούν τα αποτελέσματα."}
                        </div>
                    )}
                </div>
            </section>

            <Modal
                isOpen={selectedItem !== null}
                onClose={() => {
                    loadRequestIdRef.current += 1;
                    setSelectedItem(null);
                }}
                className="m-1.5 max-h-[calc(100dvh-0.75rem)]! max-w-[110rem] overflow-hidden! sm:m-2 sm:max-h-[calc(100dvh-1rem)]!"
            >
                {selectedItem && (
                    <div className="flex max-h-[calc(100dvh-0.75rem)] flex-col sm:max-h-[calc(100dvh-1rem)]">
                        <header className="shrink-0 border-b border-gray-200 bg-gray-50/80 px-4 py-3 dark:border-gray-800 dark:bg-gray-800/35 sm:px-6">
                            <div className="pr-12 sm:pr-16">
                                <span className={FIELD_LABEL_CLASS_NAME}>Επεξεργασία είδους</span>
                                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                                    <h3 className="min-w-0">
                                        <ItemCodeBadge code={selectedItem.ITEM_CODE} className="text-xl! sm:text-2xl!" wrap />
                                    </h3>
                                    <span className="rounded-md border border-gray-200 bg-white px-2 py-0.5 font-mono text-xs font-semibold text-gray-700 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300">
                                        KEY: {loadedKey || displayValue(selectedItem.MTRL)}
                                    </span>
                                </div>
                                <p className="mt-0.5 break-words text-sm leading-snug text-gray-600 dark:text-gray-300">
                                    {displayValue(selectedItem.ITEM_DESCR)}
                                </p>
                            </div>
                            <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-4">
                                {([
                                    ["Προτεινόμενος προμηθευτής", selectedItem.SUGGESTED_TRDR_NAME],
                                    ["Όνομα SUFFIX", selectedItem.SUFIX_NAME],
                                    ["Προμηθευτής SUFFIX", selectedItem.SUFIX_SUPPLIER],
                                    ["Κωδικός SUFFIX (CCCSUFIX)", fields.CCCSUFIX ?? selectedItem.SUFIX],
                                ] as const).map(([label, value]) => (
                                    <div key={label} className="min-w-0">
                                        <dt className={FIELD_LABEL_CLASS_NAME}>{label}</dt>
                                        <dd className={`${READONLY_VALUE_CLASS_NAME} font-semibold!`}>{displayValue(value)}</dd>
                                    </div>
                                ))}
                            </dl>
                        </header>

                        {loadingItem ? (
                            <div role="status" className="flex min-h-40 flex-col items-center justify-center gap-3 text-sm text-gray-500">
                                <Loader2 className="h-6 w-6 animate-spin text-brand-500" />
                                Φόρτωση στοιχείων είδους…
                            </div>
                        ) : loadedKey && (
                            <>
                                <div className="min-h-0 space-y-3 overflow-y-auto overscroll-contain px-3 py-3 sm:px-6">
                                    <div className="grid gap-3 lg:grid-cols-2 lg:gap-4">
                                        <div className="flex min-w-0 flex-col gap-3">
                                            <section className="flex flex-1 flex-col overflow-hidden rounded-xl border border-gray-200 dark:border-gray-700">
                                                <h4 id="edit-item-stock-title" className="px-3 py-2 text-sm font-bold text-gray-900 dark:text-gray-100">
                                                    Απόθεμα ανά κατάστημα
                                                </h4>
                                                <table aria-labelledby="edit-item-stock-title" className="w-full flex-1 text-sm tabular-nums text-gray-900 dark:text-gray-100">
                                                    <thead className="bg-gray-100 text-xs text-gray-700 dark:bg-gray-800 dark:text-gray-200">
                                                        <tr>
                                                            <th scope="col" className="px-3 py-1.5 text-left">Κατάστημα</th>
                                                            <th scope="col" className="px-1.5 py-1.5 text-right">Απόθεμα</th>
                                                            <th scope="col" className="px-1.5 py-1.5 text-right"><abbr title="Δεσμευμένα" className="sm:hidden">Δεσμ.</abbr><span className="hidden sm:inline">Δεσμευμένα</span></th>
                                                            <th scope="col" className="px-3 py-1.5 text-right"><abbr title="Ενδοδιακίνηση" className="sm:hidden">Ενδοδ.</abbr><span className="hidden sm:inline">Ενδοδιακίνηση</span></th>
                                                        </tr>
                                                    </thead>
                                                    <tbody className="divide-y divide-gray-200 dark:divide-gray-800">
                                                        {STOCK_ROWS.map(({ branch, stock, reserved, transfer }) => (
                                                            <tr key={branch} className="even:bg-gray-50 dark:even:bg-gray-800/45">
                                                                <th scope="row" className="px-3 py-1.5 text-left">
                                                                    <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${getBranchColor(branch)}`}>
                                                                        {getKnownBranchName(branch)}
                                                                    </span>
                                                                </th>
                                                                <td className="px-1.5 py-1.5 text-right font-bold">{displayValue(selectedItem[stock])}</td>
                                                                <td className="px-1.5 py-1.5 text-right">{displayValue(selectedItem[reserved])}</td>
                                                                <td className="px-3 py-1.5 text-right">{displayValue(selectedItem[transfer])}</td>
                                                            </tr>
                                                        ))}
                                                    </tbody>
                                                    <tfoot className="border-t border-brand-200 bg-brand-50 font-bold text-brand-900 dark:border-brand-800 dark:bg-brand-950/40 dark:text-brand-200">
                                                        <tr>
                                                            <th scope="row" className="px-3 py-1.5 text-left">Σύνολο</th>
                                                            <td className="px-1.5 py-1.5 text-right">{displayValue(selectedItem.TOTAL_AVAIL)}</td>
                                                            <td className="px-1.5 py-1.5 text-right">{displayValue(selectedItem.RES_TOTAL)}</td>
                                                            <td className="px-3 py-1.5 text-right">{displayValue(selectedItem.END_TOTAL)}</td>
                                                        </tr>
                                                    </tfoot>
                                                </table>
                                            </section>
                                            <section aria-label="Χονδρική, λιανική και κόστος" className="grid grid-cols-3 items-start gap-2 rounded-xl border border-brand-200 bg-brand-50/60 px-3 py-2 dark:border-brand-800 dark:bg-brand-950/30 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,0.65fr)]">
                                                {renderField("PRICEW", { withBasePrice: true, descriptionId: wholesaleWarningId })}
                                                {renderField("PRICER", { withBasePrice: true })}
                                                <div className="flex min-w-0 justify-end self-center">
                                                    <span className="inline-flex max-w-full flex-wrap items-baseline justify-end gap-x-1.5 rounded-lg border border-gray-200 bg-white/80 px-2 py-1 text-right text-xs text-gray-700 dark:border-gray-700 dark:bg-gray-800/80 dark:text-gray-200">
                                                        <span className="font-medium">Τιμή βάσης</span>
                                                        <span className="whitespace-nowrap font-bold tabular-nums">{displayValue(standCost)} €</span>
                                                    </span>
                                                </div>
                                                {wholesaleWarningId && (
                                                    <p id={wholesaleWarningId} role="status" className="col-span-full rounded-md bg-amber-100 px-2 py-1 text-xs font-medium text-amber-900 dark:bg-amber-950/60 dark:text-amber-200">
                                                        Η τιμή χονδρικής υπερβαίνει {wholesaleLimitsExceeded.join(" και ")}.
                                                    </p>
                                                )}
                                                {costAmount === 0 && (
                                                    <p className="col-span-full rounded-md bg-amber-100 px-2 py-1 text-xs font-medium text-amber-900 dark:bg-amber-950/60 dark:text-amber-200">
                                                        Η τιμή βάσης είναι 0. Δεν υπάρχει Μ.Κ (%).
                                                    </p>
                                                )}
                                            </section>
                                        </div>

                                        <section aria-labelledby="edit-item-details-title" className="rounded-xl border border-gray-200 px-3 py-2.5 dark:border-gray-700">
                                            <h4 id="edit-item-details-title" className="mb-2 text-sm font-bold text-gray-900 dark:text-gray-100">
                                                Στοιχεία είδους
                                            </h4>
                                            <div className="grid grid-cols-2 gap-x-3 gap-y-2 sm:grid-cols-4">
                                                {renderField("NAME", { className: "col-span-full" })}
                                                {renderField("CODE")}
                                                {renderField("CODE2")}
                                                {renderField("MTRUNIT1")}
                                                {renderField("MTRMANFCTR")}
                                                {renderField("VARCHAR1")}
                                                {renderField("VARCHAR2")}
                                                {renderField("VARCHAR3")}
                                                {renderField("BOOL03")}
                                            </div>

                                            <div className="mt-3 grid grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] items-end gap-x-4 gap-y-3 border-t border-gray-200 pt-3 dark:border-gray-800">
                                                <div className="col-span-full space-y-1.5">
                                                    <p className={FIELD_LABEL_CLASS_NAME}>Θέσεις / Ράφια</p>
                                                    <div className="grid grid-cols-3 gap-2 sm:gap-3">
                                                        {(["VARCHAR01", "VARCHAR02", "VARCHAR03"] as const).map(
                                                            (name, index) => (
                                                                <input
                                                                    key={name}
                                                                    type="text"
                                                                    value={toItemEditInputValue(itemExtra[name])}
                                                                    onChange={(event) => updateItemExtraField(name, event.target.value)}
                                                                    className={INPUT_CLASS_NAME}
                                                                    aria-label={`Θέση / Ράφι ${index + 1}`}
                                                                />
                                                            )
                                                        )}
                                                    </div>
                                                </div>
                                                <div className="space-y-1.5">
                                                    <label htmlFor="edit-item-check" className={`block ${FIELD_LABEL_CLASS_NAME}`}>Έλεγχος</label>
                                                    <select
                                                        id="edit-item-check"
                                                        value={toItemEditInputValue(itemExtra.BOOL03)}
                                                        onChange={(event) => updateItemExtraField("BOOL03", event.target.value)}
                                                        className={INPUT_CLASS_NAME}
                                                    >
                                                        <option value="" disabled>Επιλέξτε</option>
                                                        {BOOL03_OPTIONS.map(({ value, label }) => (
                                                            <option key={value} value={value}>{label}</option>
                                                        ))}
                                                    </select>
                                                </div>
                                                <div className="space-y-1.5">
                                                    <label htmlFor="edit-item-check-date" className={`block ${FIELD_LABEL_CLASS_NAME}`}>Ημερομηνία ελέγχου</label>
                                                    <Date03Picker
                                                        value={toItemEditInputValue(itemExtra.DATE03)}
                                                        onChange={(nextValue) => updateItemExtraField("DATE03", nextValue)}
                                                    />
                                                </div>
                                            </div>
                                        </section>
                                    </div>

                                    <section aria-label="Τιμές καταλόγου" className="min-w-0">
                                        <div className="overflow-x-auto rounded-xl border border-gray-200 dark:border-gray-700">
                                            <table aria-label="Τιμές καταλόγου σε ευρώ" className="w-full min-w-[52rem] table-fixed text-left text-sm tabular-nums text-gray-900 dark:text-gray-100">
                                                <colgroup><col className="w-10 sm:w-12" /></colgroup>
                                                {PRICE_GROUPS.map((label, index) => (
                                                    <colgroup key={label}>
                                                        <col className="w-16 sm:w-20" />
                                                        <col span={index === 0 ? 1 + SALE_MARKUP_COLUMNS.length : 1} />
                                                    </colgroup>
                                                ))}
                                                <thead className="bg-gray-100 text-xs font-semibold text-gray-700 dark:bg-gray-800 dark:text-gray-200">
                                                    <tr>
                                                        <th scope="col" rowSpan={2} className="px-1.5 py-2 text-center">Λίστα</th>
                                                        {PRICE_GROUPS.map((label, index) => (
                                                            <th key={label} scope="colgroup" colSpan={index === 0 ? 2 + SALE_MARKUP_COLUMNS.length : 2} className="border-l border-gray-200 px-2 py-1.5 dark:border-gray-700">
                                                                {label}
                                                            </th>
                                                        ))}
                                                    </tr>
                                                    <tr className="border-t border-gray-200 dark:border-gray-700">
                                                        {PRICE_GROUPS.map((label, index) => (
                                                            <Fragment key={label}>
                                                                <th scope="col" className={`${PRICE_TABLE_CELL_CLASS_NAME} border-l border-gray-200 dark:border-gray-700`}>Τιμή</th>
                                                                <th scope="col" className={PRICE_TABLE_CELL_CLASS_NAME}>Μ.Κ (%)</th>
                                                                {index === 0 && SALE_MARKUP_COLUMNS.map((column) => (
                                                                    <th key={column} scope="col" className={PRICE_TABLE_CELL_CLASS_NAME}>{column}</th>
                                                                ))}
                                                            </Fragment>
                                                        ))}
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-gray-200 dark:divide-gray-800">
                                                    {EDIT_ITEM_CATALOG_PRICE_ROWS.map(({ tier, sale, computed, suffix }) => {
                                                        const suffixPrice = selectedItem[suffix] ?? fields[suffix];
                                                        return (
                                                            <tr key={sale} className="even:bg-gray-50 dark:even:bg-gray-800/45">
                                                                <th scope="row" className="py-1 text-center font-semibold text-gray-700 dark:text-gray-400">{tier}</th>
                                                                <td className={`${PRICE_TABLE_CELL_CLASS_NAME} border-l border-gray-200 dark:border-gray-700`}>
                                                                    <input
                                                                        type="text"
                                                                        aria-label={`Τιμή πώλησης ${tier} (€)`}
                                                                        inputMode="decimal"
                                                                        value={toItemEditInputValue(fields[sale])}
                                                                        onChange={(event) => updateField(sale, event.target.value)}
                                                                        className={`${INPUT_CLASS_NAME} font-semibold tabular-nums`}
                                                                    />
                                                                </td>
                                                                <td className={PRICE_TABLE_CELL_CLASS_NAME}>
                                                                    <BasePriceValue price={fields[sale]} cost={standCost} />
                                                                </td>
                                                                <td className={PRICE_TABLE_CELL_CLASS_NAME}>
                                                                    <SaleMarkupValue price={fields[sale]} referencePrice={fields[computed]} />
                                                                </td>
                                                                <td className={PRICE_TABLE_CELL_CLASS_NAME}>
                                                                    <SaleMarkupValue price={fields[sale]} referencePrice={suffixPrice} />
                                                                </td>
                                                                <td className={`${PRICE_TABLE_CELL_CLASS_NAME} border-l border-gray-200 font-medium dark:border-gray-700`}>
                                                                    {displayValue(fields[computed])}
                                                                </td>
                                                                <td className={PRICE_TABLE_CELL_CLASS_NAME}>
                                                                    <BasePriceValue price={fields[computed]} cost={standCost} />
                                                                </td>
                                                                <td className={`${PRICE_TABLE_CELL_CLASS_NAME} border-l border-gray-200 font-semibold dark:border-gray-700`}>
                                                                    {displayValue(suffixPrice)}
                                                                </td>
                                                                <td className={PRICE_TABLE_CELL_CLASS_NAME}>
                                                                    <BasePriceValue price={suffixPrice} cost={standCost} />
                                                                </td>
                                                            </tr>
                                                        );
                                                    })}
                                                </tbody>
                                            </table>
                                        </div>
                                    </section>
                                </div>

                                <footer className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-gray-200 px-4 py-2.5 dark:border-gray-800 sm:px-6">
                                    <span role="status" className="text-xs font-medium text-amber-700 dark:text-amber-300">
                                        {hasChanges ? "Μη αποθηκευμένες αλλαγές" : ""}
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() => void saveItem()}
                                        disabled={!hasChanges || saving}
                                        className="ml-auto inline-flex items-center gap-2 rounded-lg bg-brand-500 px-4 py-2 text-sm font-medium text-white transition hover:bg-brand-600 disabled:cursor-not-allowed disabled:bg-gray-300 dark:disabled:bg-gray-700"
                                    >
                                        {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                                        {saving ? "Αποθήκευση..." : "Αποθήκευση αλλαγών"}
                                    </button>
                                </footer>
                            </>
                        )}
                    </div>
                )}
            </Modal>
        </div>
    );
}
