"use client";

import PageBreadcrumb from "@/components/template-components/common/PageBreadCrumb";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useCustomerStore } from "@/stores/customerStore";
import { useCustomerSearchStore } from "@/stores/customerSearchStore";
import { useRouter, useSearchParams } from "next/navigation";
import SearchBar from "@/components/search/search-bar";
import { SEARCH_PANEL_VIEWPORT_MAX_HEIGHT_CLASS } from "@/components/search/search-layout";
import CustomerResults from "@/components/customer/customer-results";
import { useSearchCustomersMutation } from "@/hooks/queries/useApiMutations";
import CreateRetailCustomerModal from "@/components/customer/create-retail-customer-modal";
import { ArrowRight, ChevronDown, Plus } from "@/lib/icons/lucide";
import type { CustomerSearchMode, ICustomerInfo } from "@/lib/interface";
import { getSearchPartsHref } from "@/lib/utils/search-parts-navigation";
import CustomerStatementDrawer from "@/components/customer/customer-statement-drawer";
import CustomerSalesDrawer from "@/components/customer/customer-sales-drawer";

const SEARCH_MODES = {
    general: { label: "Γενική αναζήτηση", placeholder: "Όνομα πελάτη, τηλέφωνο, email, ΑΦΜ…" },
    code: { label: "Κωδικός πελάτη", placeholder: "Π.χ. 004218" },
    afm: { label: "ΑΦΜ", placeholder: "Π.χ. 012345678" },
} satisfies Record<CustomerSearchMode, { label: string; placeholder: string }>;

export default function SearchCustomerClient() {
    const [mode, setMode] = useState<CustomerSearchMode>("general");
    const [loading, setLoading] = useState(false);
    const [errorMessage, setErrorMessage] = useState("");
    const [isCreateRetailOpen, setIsCreateRetailOpen] = useState(false);
    const [statementCustomer, setStatementCustomer] = useState<ICustomerInfo | null>(null);
    const [salesCustomer, setSalesCustomer] = useState<ICustomerInfo | null>(null);
    const search = useCustomerSearchStore((state) => state.search);
    const customers = useCustomerSearchStore((state) => state.customers);
    const hasSearched = useCustomerSearchStore((state) => state.hasSearched);
    const setSearchValue = useCustomerSearchStore((state) => state.setSearch);
    const setCustomerResults = useCustomerSearchStore((state) => state.setCustomers);
    const setSearchAttempted = useCustomerSearchStore((state) => state.setHasSearched);
    const clearSearchState = useCustomerSearchStore((state) => state.clearSearchState);
    const setCustomer = useCustomerStore((state) => state.setCustomer);
    const router = useRouter();
    const part = useSearchParams().get("part") ?? "";
    const searchInputRef = useRef<HTMLInputElement>(null);
    const latestRequest = useRef(0);
    const searchCustomersMutation = useSearchCustomersMutation();

    const handleSelectCustomer = (customer: ICustomerInfo) => {
        setCustomer(customer);
        router.push(getSearchPartsHref(String(customer.TRDR), part));
    };

    useLayoutEffect(() => {
        clearSearchState();
        return () => {
            latestRequest.current += 1;
            clearSearchState();
        };
    }, [clearSearchState]);

    useEffect(() => {
        searchInputRef.current?.focus();
    }, []);

    const resetResults = () => {
        latestRequest.current += 1;
        setCustomerResults([]);
        setSearchAttempted(false);
        setErrorMessage("");
        setLoading(false);
    };

    const handleSearch = async () => {
        const trimmedSearch = search.trim();

        if (!trimmedSearch) return;

        const request = ++latestRequest.current;
        setErrorMessage("");
        setCustomerResults([]);
        setSearchValue(trimmedSearch);
        setSearchAttempted(true);
        setLoading(true);

        try {
            const data = await searchCustomersMutation.mutateAsync({ search: trimmedSearch, mode });

            if (request !== latestRequest.current) return;
            if (data.success) {
                setCustomerResults(data.rows);
            } else {
                setCustomerResults([]);
            }
        } catch (error) {
            if (request !== latestRequest.current) return;
            setCustomerResults([]);
            setErrorMessage(
                error instanceof Error
                    ? error.message
                    : "Η αναζήτηση πελατών δεν είναι διαθέσιμη προσωρινά"
            );
            console.error(error);
        } finally {
            if (request === latestRequest.current) setLoading(false);
        }
    };

    return (
        <div>
            <PageBreadcrumb pageTitle="Αναζήτηση Πελάτη" />

            <div className={`${SEARCH_PANEL_VIEWPORT_MAX_HEIGHT_CLASS} overflow-y-auto overscroll-contain rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-[#0f172a]/95`}>
                <div className="sticky top-0 z-10 bg-white px-5 pt-7 dark:bg-[#0f172a]">
                    <div className="mx-auto w-full max-w-[820px] text-center xl:max-w-[1120px] 2xl:max-w-[1360px]">
                        <h3 className="mb-4 text-theme-xl font-semibold text-gray-800 dark:text-white/90 sm:text-2xl">
                            Βρείτε τον πελάτη στη λίστα των καταχωρημένων πελατών
                        </h3>

                        <SearchBar
                            inputRef={searchInputRef}
                            value={search}
                            onChange={setSearchValue}
                            onSearch={handleSearch}
                            onClear={() => {
                                resetResults();
                                setSearchValue("");
                                searchInputRef.current?.focus();
                            }}
                            placeholder={SEARCH_MODES[mode].placeholder}
                            inputAriaLabel={SEARCH_MODES[mode].label}
                            inputMode={mode === "afm" ? "numeric" : "search"}
                            clearOnFocus={false}
                            loading={loading}
                            containerClassName="mt-6 flex-wrap sm:flex-nowrap"
                            leadingControl={
                                <div className="flex w-full shrink-0 sm:w-auto">
                                    <div className="relative">
                                        <select
                                            aria-label="Τύπος αναζήτησης πελάτη"
                                            value={mode}
                                            onChange={(event) => {
                                                setMode(event.target.value as CustomerSearchMode);
                                                resetResults();
                                            }}
                                            className="h-11 appearance-none rounded-full border border-gray-300 bg-gray-50 py-2 pl-4 pr-9 text-sm text-gray-800 outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-200/40 dark:border-brand-500/20 dark:bg-gray-900 dark:text-white"
                                        >
                                            {Object.entries(SEARCH_MODES).map(([value, option]) => (
                                                <option key={value} value={value}>{option.label}</option>
                                            ))}
                                        </select>
                                        <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-gray-500 dark:text-gray-400" />
                                    </div>
                                </div>
                            }
                        />
                        <button
                            type="button"
                            onClick={() => setIsCreateRetailOpen(true)}
                            className="group mt-3 flex w-full items-center gap-2.5 rounded-lg border border-dashed border-gray-200 bg-white px-3.5 py-2.5 text-left transition hover:border-gray-300 hover:bg-gray-50/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/20 dark:border-gray-800 dark:bg-white/[0.02] dark:hover:border-gray-700 dark:hover:bg-white/[0.04]"
                        >
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-gray-400 ring-1 ring-gray-200 transition group-hover:text-brand-500 dark:bg-gray-900 dark:ring-gray-800 dark:group-hover:text-brand-400">
                                <Plus className="h-4 w-4" />
                            </span>
                            <span className="min-w-0 flex-1 text-sm text-gray-600 dark:text-gray-300">
                                Δεν είναι καταχωρημένος ο πελάτης;{" "}
                                <span className="font-semibold text-brand-600 group-hover:text-brand-700 dark:text-brand-400 dark:group-hover:text-brand-300">
                                    Δημιουργία πελάτη λιανικής
                                </span>
                            </span>
                            <ArrowRight className="h-4 w-4 shrink-0 text-gray-300 transition-transform group-hover:translate-x-0.5 group-hover:text-brand-500 dark:text-gray-600 dark:group-hover:text-brand-400" />
                        </button>
                    </div>
                </div>

                <div className="px-5 pb-7 xl:px-10 xl:pb-12">
                    <div className="mx-auto mt-6 w-full max-w-[820px] space-y-3 text-left xl:max-w-[1120px] 2xl:max-w-[1360px]">
                        {errorMessage && (
                            <p className="mb-3 text-sm text-error-600">
                                {errorMessage}
                            </p>
                        )}

                        {customers.length > 0 && (
                            <p className="mb-3 text-sm text-gray-500">
                                Βρέθηκαν {customers.length} πελάτες
                            </p>
                        )}

                        <CustomerResults
                            customers={customers}
                            onSelectCustomer={handleSelectCustomer}
                            onOpenStatement={setStatementCustomer}
                            onOpenSales={setSalesCustomer}
                        />

                        {hasSearched && !loading && !errorMessage && customers.length === 0 && (
                            <p role="status" className="mt-6 text-center text-sm text-gray-400">
                                {mode === "general"
                                    ? "Δεν βρέθηκαν πελάτες"
                                    : `Δεν βρέθηκε ακριβής αντιστοίχιση στο πεδίο «${SEARCH_MODES[mode].label}».`}
                            </p>
                        )}
                    </div>
                </div>
            </div>

            {isCreateRetailOpen && (
                <CreateRetailCustomerModal
                    onClose={() => setIsCreateRetailOpen(false)}
                    onCreated={(customer) => {
                        setIsCreateRetailOpen(false);
                        handleSelectCustomer(customer);
                    }}
                />
            )}

            {statementCustomer && (
                <CustomerStatementDrawer
                    customer={statementCustomer}
                    onClose={() => setStatementCustomer(null)}
                />
            )}

            {salesCustomer && (
                <CustomerSalesDrawer
                    customer={salesCustomer}
                    onClose={() => setSalesCustomer(null)}
                />
            )}
        </div>
    );
}
