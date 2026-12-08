"use client";

import PageBreadcrumb from "@/components/template-components/common/PageBreadCrumb";
import { Modal } from "@/components/ui/modal";
import {
    useCallback,
    useEffect,
    useLayoutEffect,
    useRef,
    useState,
} from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { useSearchPartsStore } from "@/stores/searchPartsStore";
import { useCustomerStore } from "@/stores/customerStore";
import { useAuthStore } from "@/stores/authStore";
import type { ICustomerInfo, IItem } from "@/lib/interface";
import PartsSearchModal from "@/components/search/parts-search-modal";
import CustomerSearchModal from "@/components/search/customer-search-modal";
import SearchBar from "@/components/search/search-bar";
import {
    SEARCH_PANEL_VIEWPORT_MAX_HEIGHT_CLASS,
    WIDE_COLLAPSED_SUMMARY_WIDTH_CLASSES,
    WIDE_LAYOUT_MEDIA_QUERY,
    WIDE_MAIN_COLUMN_CLASSES,
    WIDE_PAGE_SHELL_HEIGHT_CLASSES,
    WIDE_SPLIT_ROW_CLASSES,
    WIDE_SUMMARY_COLUMN_CLASSES,
} from "@/components/search/search-layout";
import PartsResultsContainer from "@/components/parts/parts-results-container";
import PartInsightsModal, {
    type InsightSectionState,
} from "@/components/parts/part-insights-modal";
import CustomerOrderSummary from "@/components/order-summary/customer-order-summary";
import { SUMMARY_PANEL_XL_WIDTH_CLASS_NAME } from "@/components/ui/summary-panel/summary-panel";
import {
    useFetchCustomerByTrdrMutation,
    useFetchPartCompetitionSalesMutation,
    useFetchPartLastOrdersMutation,
    useFetchRequestedPriceRequestsMutation,
} from "@/hooks/queries/useApiMutations";
import { useSearchPartsBasketController } from "@/hooks/search-parts/use-search-parts-basket-controller";
import { useSearchPartsResultsController } from "@/hooks/search-parts/use-search-parts-results-controller";
import { useSearchPartsPageController } from "@/hooks/search-parts/use-search-parts-page-controller";
import { useCan } from "@/hooks/usePermissions";
import type {
    CompetitionSalesResponse,
    LastOrdersResponse,
} from "@/lib/part-insights";
import { ArrowRight, UserSearch } from "@/lib/icons/lucide";
import { normalizeBranchCode } from "@/lib/auth/branches";

export default function SearchPartsClient() {
    const canRequestPrice = useCan()("request-price");
    const hasMounted = true;

    const search = useSearchPartsStore((state) => state.searchTerm);
    const setSearch = useSearchPartsStore((state) => state.setSearchTerm);
    const items = useSearchPartsStore((state) => state.items);
    const setItems = useSearchPartsStore((state) => state.setItems);
    const hasSearched = useSearchPartsStore((state) => state.hasSearched);
    const setHasSearched = useSearchPartsStore((state) => state.setHasSearched);
    const searchStateTrdr = useSearchPartsStore((state) => state.trdr);
    const setSearchStateTrdr = useSearchPartsStore((state) => state.setTrdr);
    const clearSearchPartsState = useSearchPartsStore((state) => state.clearState);
    const customer = useCustomerStore((state) => state.customer);
    const setCustomer = useCustomerStore((state) => state.setCustomer);
    const clearCustomer = useCustomerStore((state) => state.clearCustomer);
    const user = useAuthStore((state) => state.user);

    const router = useRouter();
    const searchParams = useSearchParams();

    const modalInputRef = useRef<HTMLInputElement>(null);
    const customerModalInputRef = useRef<HTMLInputElement>(null);
    const resultsContainerRef = useRef<HTMLDivElement>(null);
    const searchInputRef = useRef<HTMLInputElement>(null);
    const pendingScopedNavigationRef = useRef(false);
    const lastUrlPartSearchRef = useRef<string | null>(null);
    const customerHydrationAttemptedRef = useRef<Set<string>>(new Set());
    const partInsightsRequestIdRef = useRef(0);
    useLayoutEffect(() => {
        clearSearchPartsState();
        const keptTrdr =
            String(useCustomerStore.getState().customer?.TRDR ?? "").trim() || null;
        useSearchPartsStore.getState().setTrdr(keptTrdr);
        return clearSearchPartsState;
    }, [clearSearchPartsState]);

    const { mutateAsync: fetchCustomerByTrdr } = useFetchCustomerByTrdrMutation();
    const { mutateAsync: fetchPartLastOrders } = useFetchPartLastOrdersMutation();
    const { mutateAsync: fetchPartCompetitionSales } =
        useFetchPartCompetitionSalesMutation();
    const { mutateAsync: fetchRequestedPriceRequests } =
        useFetchRequestedPriceRequestsMutation();
    const [storesReady, setStoresReady] = useState(false);
    const [orderConfirmOpen, setOrderConfirmOpen] = useState(false);
    const [pendingPriceRequestCount, setPendingPriceRequestCount] = useState(0);
    const [resultsTextFilter, setResultsTextFilter] = useState("");
    const [partInsightsItem, setPartInsightsItem] = useState<IItem | null>(null);
    const [lastOrdersState, setLastOrdersState] = useState<
        InsightSectionState<LastOrdersResponse>
    >({ loading: false, error: "", data: null });
    const [competitionState, setCompetitionState] = useState<
        InsightSectionState<CompetitionSalesResponse>
    >({ loading: false, error: "", data: null });

    const pageController = useSearchPartsPageController({
        customer,
        search,
        setSearch,
        setItems,
        setHasSearched,
        setSearchStateTrdr,
    });
    const {
        modalSearch,
        setModalSearch,
        customerModalSearch,
        setCustomerModalSearch,
        customerResults,
        loading,
        customerModalLoading,
        customerModalHasSearched,
        customerModalError,
        isSearchModalOpen,
        closeSearchModal,
        isCustomerModalOpen,
        closeCustomerModal,
        handleOpenSearchModal,
        handleOpenCustomerModal,
        invalidateSearchResults,
        runSearch: runPageDirectSearch,
        handleSearch: runPageSearch,
        handleModalSearch: runPageModalSearch,
        handleCustomerModalSearch,
    } = pageController;

    const basketController = useSearchPartsBasketController({
        customer,
        currentBranchCode: normalizeBranchCode(user?.mainBranch),
        userId: user?.username,
        searchItems: items,
    });
    const resultsController = useSearchPartsResultsController({
        user,
        customer,
        onCustomerBasketChanged: basketController.handleRefreshBasket,
        items,
        hasMounted,
        resultsContainerRef,
    });
    const { showSidebar } = resultsController;

    useEffect(() => {
        const wideLayoutQuery = window.matchMedia(WIDE_LAYOUT_MEDIA_QUERY);
        const handleWideLayoutChange = (event: MediaQueryListEvent) => {
            if (!event.matches) {
                showSidebar();
            }
        };

        wideLayoutQuery.addEventListener("change", handleWideLayoutChange);
        return () => {
            wideLayoutQuery.removeEventListener("change", handleWideLayoutChange);
        };
    }, [showSidebar]);

    const handleUpdateQty = basketController.handleUpdateQty;

    const handleOpenPartInsights = useCallback((item: IItem) => {
        const trdr = String(customer?.TRDR ?? "").trim();
        const mtrl = String(item.MTRL ?? "").trim();

        if (!trdr || !mtrl) {
            return;
        }

        const requestId = ++partInsightsRequestIdRef.current;
        const payload = { trdr, mtrl };

        setPartInsightsItem(item);
        setLastOrdersState({ loading: true, error: "", data: null });
        setCompetitionState({ loading: true, error: "", data: null });

        void fetchPartLastOrders(payload)
            .then((data) => {
                if (partInsightsRequestIdRef.current === requestId) {
                    setLastOrdersState({ loading: false, error: "", data });
                }
            })
            .catch((error: unknown) => {
                if (partInsightsRequestIdRef.current === requestId) {
                    setLastOrdersState({
                        loading: false,
                        error: error instanceof Error
                            ? error.message
                            : "Αποτυχία φόρτωσης των προηγούμενων αγορών.",
                        data: null,
                    });
                }
            });

        void fetchPartCompetitionSales(payload)
            .then((data) => {
                if (partInsightsRequestIdRef.current === requestId) {
                    setCompetitionState({ loading: false, error: "", data });
                }
            })
            .catch((error: unknown) => {
                if (partInsightsRequestIdRef.current === requestId) {
                    setCompetitionState({
                        loading: false,
                        error: error instanceof Error
                            ? error.message
                            : "Αποτυχία φόρτωσης των στοιχείων ανταγωνισμού.",
                        data: null,
                    });
                }
            });
    }, [customer?.TRDR, fetchPartCompetitionSales, fetchPartLastOrders]);

    const handleClosePartInsights = useCallback(() => {
        partInsightsRequestIdRef.current += 1;
        setPartInsightsItem(null);
    }, []);

    const resetScopedSearchState = resultsController.resetScopedResultsState;
    const prepareResultsForSearch = resultsController.prepareForSearch;

    const handleSearch = async () => {
        setResultsTextFilter("");
        prepareResultsForSearch();
        await runPageSearch();
    };

    const handleModalSearch = async () => {
        setResultsTextFilter("");
        prepareResultsForSearch();
        await runPageModalSearch();
    };

    useEffect(() => {
        const urlPart = String(searchParams.get("part") ?? "").trim();

        if (!urlPart) {
            lastUrlPartSearchRef.current = null;
            return;
        }

        const urlTrdr = String(searchParams.get("trdr") ?? "").trim();
        const customerTrdr = String(customer?.TRDR ?? "").trim();
        const effectiveTrdr = urlTrdr || customerTrdr || null;
        const searchKey = [effectiveTrdr, urlPart].join("|");

        if (lastUrlPartSearchRef.current === searchKey) {
            return;
        }

        lastUrlPartSearchRef.current = searchKey;
        pendingScopedNavigationRef.current = Boolean(urlTrdr);
        setResultsTextFilter("");
        prepareResultsForSearch();

        void runPageDirectSearch(urlPart, effectiveTrdr).then((hasRunSearch) => {
            if (!hasRunSearch) {
                return;
            }

            requestAnimationFrame(() => {
                resultsContainerRef.current?.scrollTo({
                    top: 0,
                    behavior: "smooth",
                });
            });
        });
    }, [
        customer?.TRDR,
        prepareResultsForSearch,
        runPageDirectSearch,
        searchParams,
    ]);

    useEffect(() => {
        const syncStoresReady = () => {
            if (useCustomerStore.persist.hasHydrated()) {
                setStoresReady(true);
            }
        };

        syncStoresReady();

        return useCustomerStore.persist.onFinishHydration(syncStoresReady);
    }, []);

    useEffect(() => {
        if (!storesReady) {
            return;
        }

        const persistedCustomer = useCustomerStore.getState().customer;
        if (persistedCustomer) {
            setCustomer(persistedCustomer);
        }
    }, [setCustomer, storesReady]);

    useEffect(() => {
        if (!storesReady || !hasMounted) {
            return;
        }

        const customerTrdr = String(customer?.TRDR ?? "").trim();
        const urlTrdr = String(searchParams.get("trdr") ?? "").trim();

        if (customerTrdr && !urlTrdr) {
            pendingScopedNavigationRef.current = true;
            router.replace(`/search-parts?trdr=${customerTrdr}`);
            return;
        }

        if (urlTrdr) {
            pendingScopedNavigationRef.current = false;
        }
    }, [customer?.TRDR, hasMounted, router, searchParams, storesReady]);

    useEffect(() => {
        if (!storesReady) {
            return;
        }

        const urlTrdr = String(searchParams.get("trdr") ?? "").trim();

        if (!urlTrdr) {
            return;
        }

        if (customerHydrationAttemptedRef.current.has(urlTrdr)) {
            return;
        }

        customerHydrationAttemptedRef.current.add(urlTrdr);

        void fetchCustomerByTrdr({
            trdr: urlTrdr,
            name: customer?.NAME,
        })
            .then((resolvedCustomer) => {
                if (String(resolvedCustomer.TRDR ?? "").trim() !== urlTrdr) {
                    return;
                }

                setCustomer(resolvedCustomer);
                setSearchStateTrdr(urlTrdr);
            })
            .catch(() => {
                customerHydrationAttemptedRef.current.delete(urlTrdr);
            });
    }, [
        customer?.NAME,
        customer?.TRDR,
        fetchCustomerByTrdr,
        searchParams,
        setCustomer,
        setSearchStateTrdr,
        storesReady,
    ]);

    useEffect(() => {
        if (!storesReady) {
            return;
        }

        const customerTrdr = String(customer?.TRDR ?? "").trim() || null;
        const snapshotTrdr = String(searchStateTrdr ?? "").trim() || null;

        if (customerTrdr === snapshotTrdr) {
            return;
        }

        const activeSearch = search.trim();
        const shouldRepeatSearch = hasSearched && activeSearch.length > 0;

        invalidateSearchResults();
        resetScopedSearchState({ resetScroll: true });
        setSearchStateTrdr(customerTrdr);

        if (shouldRepeatSearch) {
            void runPageDirectSearch(activeSearch, customerTrdr);
        }
    }, [
        customer?.TRDR,
        hasSearched,
        invalidateSearchResults,
        resetScopedSearchState,
        runPageDirectSearch,
        search,
        searchStateTrdr,
        setSearchStateTrdr,
        storesReady,
    ]);

    useEffect(() => {
        if (hasMounted) {
            searchInputRef.current?.focus();
        }
    }, [hasMounted]);

    useEffect(() => {
        if (isSearchModalOpen) {
            modalInputRef.current?.focus();
        }
    }, [isSearchModalOpen]);

    useEffect(() => {
        if (isCustomerModalOpen) {
            customerModalInputRef.current?.focus();
        }
    }, [isCustomerModalOpen]);

    useEffect(() => {
        const handleEnterShortcut = (event: KeyboardEvent) => {
            if (
                event.key !== "Enter" ||
                isSearchModalOpen ||
                isCustomerModalOpen
            ) {
                return;
            }

            const activeElement = document.activeElement as HTMLElement | null;
            const tagName = activeElement?.tagName.toLowerCase();
            const isTypingContext =
                tagName === "input" ||
                tagName === "textarea" ||
                tagName === "select" ||
                tagName === "button" ||
                activeElement?.isContentEditable;

            if (isTypingContext) {
                return;
            }

            event.preventDefault();
            handleOpenSearchModal();
        };

        window.addEventListener("keydown", handleEnterShortcut);

        return () => {
            window.removeEventListener("keydown", handleEnterShortcut);
        };
    }, [
        handleOpenSearchModal,
        isCustomerModalOpen,
        isSearchModalOpen,
    ]);

    const handleCustomerSelect = (selectedCustomer: ICustomerInfo) => {
        const activeSearch = search.trim();
        const shouldRepeatSearch = hasSearched && activeSearch.length > 0;

        pendingScopedNavigationRef.current = true;
        setCustomer(selectedCustomer);
        invalidateSearchResults();
        setSearchStateTrdr(String(selectedCustomer.TRDR).trim() || null);
        setModalSearch("");
        resetScopedSearchState({ resetScroll: true });
        closeCustomerModal();
        router.replace(`/search-parts?trdr=${selectedCustomer.TRDR}`);

        if (shouldRepeatSearch) {
            void runPageDirectSearch(activeSearch, String(selectedCustomer.TRDR).trim() || null);
        }
    };

    const handleClearCustomer = () => {
        const activeSearch = search.trim();
        const shouldRepeatSearch = hasSearched && activeSearch.length > 0;

        pendingScopedNavigationRef.current = false;
        clearCustomer();
        invalidateSearchResults();
        setSearchStateTrdr(null);
        resetScopedSearchState({ resetScroll: true });
        router.replace("/search-parts");

        if (shouldRepeatSearch) {
            void runPageDirectSearch(activeSearch, null);
        }
    };

    // After a successful order the previous parts search is no longer useful:
    // empty the results and return to the plain `?trdr=` state (customer kept,
    // so the success message and a new order can follow).
    const resetSearchAfterOrder = useCallback(() => {
        const customerTrdr = String(customer?.TRDR ?? "").trim() || null;

        invalidateSearchResults();
        clearSearchPartsState();
        setSearchStateTrdr(customerTrdr);
        setResultsTextFilter("");
        resetScopedSearchState({ resetScroll: true });
        handleClosePartInsights();

        if (searchParams.get("part")) {
            router.replace(
                customerTrdr ? `/search-parts?trdr=${customerTrdr}` : "/search-parts"
            );
        }
    }, [
        clearSearchPartsState,
        customer?.TRDR,
        handleClosePartInsights,
        invalidateSearchResults,
        resetScopedSearchState,
        router,
        searchParams,
        setSearchStateTrdr,
    ]);

    const submitOrder = useCallback(async () => {
        const submitted = await basketController.handleSendOrder();

        if (submitted) {
            resetSearchAfterOrder();
        }
    }, [basketController, resetSearchAfterOrder]);

    const handleSendOrder = useCallback(async () => {
        if (!customer) {
            return;
        }

        try {
            const data = await fetchRequestedPriceRequests();
            const pendingForCustomer = (data.rows ?? []).filter(
                (row) => String(row.TRDR ?? "").trim() === String(customer.TRDR).trim()
            );

            if (pendingForCustomer.length > 0) {
                setPendingPriceRequestCount(pendingForCustomer.length);
                setOrderConfirmOpen(true);
                return;
            }
        } catch {
            await submitOrder();
            return;
        }

        await submitOrder();
    }, [customer, fetchRequestedPriceRequests, submitOrder]);

    const handleConfirmSendOrder = useCallback(async () => {
        setOrderConfirmOpen(false);
        await submitOrder();
    }, [submitOrder]);

    return (
        <div className={`flex min-h-[calc(100dvh-8rem)] min-w-0 max-w-full flex-col md:min-h-[calc(100dvh-9rem)] ${WIDE_PAGE_SHELL_HEIGHT_CLASSES}`}>
            {!resultsController.hasScrolledResults && (
                <div className="shrink-0">
                    <PageBreadcrumb
                        pageTitle="Αναζήτηση Ανταλλακτικών"
                        {...(customer ? { backHref: "/search-customer", backLabel: "Επιστροφή στην αναζήτηση πελατών" } : {})}
                    />
                </div>
            )}

            <div className={`flex min-w-0 max-w-full flex-col gap-4 ${WIDE_SPLIT_ROW_CLASSES}`}>
                <div
                    className={`order-2 flex min-w-0 w-full shrink-0 flex-col transition-all duration-300 ${WIDE_MAIN_COLUMN_CLASSES} ${customer != null && resultsController.sidebarVisible ? "xl:basis-2/3" : ""}`}
                >
                    <div className={`${SEARCH_PANEL_VIEWPORT_MAX_HEIGHT_CLASS} flex min-h-0 flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white transition-all duration-300 dark:border-gray-800 dark:bg-[#0f172a]/95 xl:h-full xl:max-h-none xl:flex-1`}>
                        <div className="shrink-0 px-5 py-6 dark:border-gray-800 xl:px-10">
                            <div className="mx-auto w-full max-w-[820px] text-center xl:max-w-[1120px] 2xl:max-w-[1360px]">
                                <h3
                                    className={`overflow-hidden text-theme-xl font-semibold text-gray-800 transition-all duration-300 dark:text-white/90 sm:text-2xl ${resultsController.hasScrolledResults
                                        ? "mb-0 max-h-0 opacity-0"
                                        : "mb-4 max-h-16 opacity-100"
                                        }`}
                                >
                                    Βρείτε το ανταλλακτικό που ψάχνετε
                                </h3>

                                <SearchBar
                                    inputRef={searchInputRef}
                                    value={search}
                                    onChange={setSearch}
                                    onSearch={handleSearch}
                                    onClear={() => setSearch("")}
                                    placeholder="Κωδικός ανταλλακτικού, όνομα, περιγραφή..."
                                    loading={loading}
                                    clearOnFocus={false}
                                    containerClassName={resultsController.hasScrolledResults ? "mt-0" : "mt-6"}
                                    searchButtonClassName="font-medium shadow-sm transition-all duration-200 hover:bg-brand-600 hover:shadow-md"
                                />

                                {!customer && (
                                    <Link
                                        href="/search-customer"
                                        className="group mt-3 flex w-full items-center gap-2.5 rounded-lg border border-dashed border-gray-200 bg-white px-3.5 py-2.5 text-left transition hover:border-gray-300 hover:bg-gray-50/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/20 dark:border-gray-800 dark:bg-white/[0.02] dark:hover:border-gray-700 dark:hover:bg-white/[0.04]"
                                    >
                                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-gray-400 ring-1 ring-gray-200 transition group-hover:text-brand-500 dark:bg-gray-900 dark:ring-gray-800 dark:group-hover:text-brand-400">
                                            <UserSearch className="h-4 w-4" />
                                        </span>

                                        <span className="min-w-0 flex-1 text-sm text-gray-600 dark:text-gray-300">
                                            Δεν έχει επιλεγεί πελάτης. {" "}
                                            <span className="font-semibold text-brand-600 group-hover:text-brand-700 dark:text-brand-400 dark:group-hover:text-brand-300">
                                                Αναζήτηση πελάτη
                                            </span>
                                        </span>

                                        <ArrowRight className="h-4 w-4 shrink-0 text-gray-300 transition-transform group-hover:translate-x-0.5 group-hover:text-brand-500 dark:text-gray-600 dark:group-hover:text-brand-400" />
                                    </Link>
                                )}
                            </div>
                        </div>

                        <PartsResultsContainer
                            layout={{
                                hasCustomer: customer != null,
                                customer,
                                resultsContainerRef,
                                onResultsScroll: resultsController.handleResultsScroll,
                                hasScrolledResults: resultsController.hasScrolledResults,
                                isResultsScrollable: resultsController.isResultsScrollable,
                                onOpenSearchModal: handleOpenSearchModal,
                            }}
                            results={{
                                items,
                                loading,
                                hasSearched,
                                textFilter: resultsTextFilter,
                                onTextFilterChange: setResultsTextFilter,
                                currentBranchCode: resultsController.currentBranchCode,
                                stockRequestCardsVisible: resultsController.stockRequestCardsVisible,
                                onToggleStockRequestCardsVisibility: resultsController.toggleStockRequestCardsVisibility,
                                onToggleAllExpanded: resultsController.toggleAllExpanded,
                                areAllResultsExpanded: resultsController.areAllResultsExpanded,
                                expandedItems: resultsController.expandedItems,
                                getExpandedItemKey: resultsController.getExpandedItemKey,
                                toggleExpanded: resultsController.toggleExpanded,
                                onOpenPartInsights: handleOpenPartInsights,
                            }}
                            endo={{
                                getBranchOptions: resultsController.getEndoBranchOptions,
                                getEndoRequestedQty: resultsController.getEndoRequestedQty,
                                getEndoPendingQty: resultsController.getEndoPendingQty,
                                setEndoRequestedQty: resultsController.setEndoRequestedQty,
                                onAddToEndoBasket: resultsController.handleAddToEndoBasket,
                                isAddingToEndoBasket: resultsController.isAddingToEndoBasket,
                                onSubmitEndoPriority: resultsController.handleSubmitEndoPriority,
                                isSubmittingEndoPriority: resultsController.isSubmittingEndoPriority,
                            }}
                            basket={{
                                findBasketItem: basketController.findBasketItem,
                                getQuantity: basketController.getQuantity,
                                onQuantityChange: basketController.setQuantity,
                                addingToBasket: basketController.addingToBasket,
                                getStoreStock: resultsController.getStoreStock,
                                getStoreOrderQuantity: resultsController.getStoreOrderQuantity,
                                stockRequestStatuses: resultsController.stockRequestStatuses,
                                stockRequestErrors: resultsController.stockRequestErrors,
                                submittingStockRequests: resultsController.submittingStockRequests,
                                requestedPrices: basketController.requestedPrices,
                                discountPercentages: basketController.discountPercentages,
                                submittingRequestedPrices: basketController.submittingRequestedPrices,
                                onRequestedPriceValueChange: basketController.setRequestedPriceValue,
                                onDiscountPercentageChange: basketController.setDiscountPercentageValue,
                                onAddToBasket: basketController.handleAddToBasket,
                                onRequestPrice: basketController.handleRequestPrice,
                                onStoreOrderQuantityChange: resultsController.setStoreOrderQuantity,
                                onSubmitStockRequest: resultsController.handleSubmitStockRequest,
                                formatPrice: basketController.formatPrice,
                            }}
                        />
                    </div>
                </div>

                {customer && (
                    <div className={`order-3 min-w-0 w-full max-w-full ${WIDE_SUMMARY_COLUMN_CLASSES} ${resultsController.sidebarVisible ? SUMMARY_PANEL_XL_WIDTH_CLASS_NAME : WIDE_COLLAPSED_SUMMARY_WIDTH_CLASSES}`}>
                        <CustomerOrderSummary
                            customer={customer}
                            basket={basketController.basket}
                            loading={basketController.basketLoading}
                            error={basketController.basketError}
                            successMessage={
                                basketController.orderSubmittedSuccess ? (
                                    <div className="space-y-3">
                                        <p className="font-semibold">
                                            Η παραγγελία καταχωρήθηκε επιτυχώς.
                                        </p>
                                        <p className="text-xs opacity-90">
                                            Μπορείτε να επιστρέψετε στην αρχική σελίδα ή να συνεχίσετε με νέα παραγγελία.
                                        </p>
                                        <button
                                            type="button"
                                            onClick={() => router.push("/")}
                                            className="inline-flex items-center rounded-lg bg-green-600 px-3.5 py-2 text-xs font-medium text-white transition hover:bg-green-700"
                                        >
                                            Επιστροφή στην αρχική
                                        </button>
                                    </div>
                                ) : undefined
                            }
                            onRefresh={basketController.handleRefreshBasket}
                            selectedItems={basketController.selectedItems}
                            selectedCount={basketController.selectedItemsList.length}
                            selectedTotal={basketController.selectedTotal}
                            receiptType={basketController.receiptType}
                            onReceiptTypeChange={basketController.setReceiptType}
                            notes={basketController.notes}
                            onNotesChange={basketController.setNotes}
                            onSendOrder={handleSendOrder}
                            sendingOrder={basketController.sendingOrder}
                            onToggleItem={basketController.handleToggleSelectedItem}
                            onRemoveItem={basketController.handleRemoveItem}
                            removingItems={basketController.removingBasketItems}
                            onRemoveSelectedItems={basketController.handleRemoveSelectedItems}
                            removingSelectedItems={basketController.removingSelectedBasketItems}
                            onChangeQuantity={handleUpdateQty}
                            requestedPriceValues={basketController.basketLineRequestedPrices}
                            onRequestedPriceValueChange={basketController.setBasketLineRequestedPriceValue}
                            onRequestPrice={canRequestPrice ? basketController.handleRequestBasketLinePrice : undefined}
                            submittingRequestedPrices={basketController.submittingBasketLineRequestedPrices}
                            collapsible
                            collapsed={!resultsController.sidebarVisible}
                            onToggleCollapse={resultsController.handleToggleSidebarVisibility}
                            fitContentWhenStacked
                            wideLayoutBreakpoint="xl"
                            onClearCustomer={handleClearCustomer}
                            onOpenCustomerModal={handleOpenCustomerModal}
                        />
                    </div>
                )}
            </div>

            <PartsSearchModal
                isOpen={isSearchModalOpen}
                onClose={closeSearchModal}
                inputRef={modalInputRef}
                searchValue={modalSearch}
                onSearchValueChange={setModalSearch}
                onSearch={handleModalSearch}
                loading={loading}
            />

            <CustomerSearchModal
                isOpen={isCustomerModalOpen}
                onClose={closeCustomerModal}
                inputRef={customerModalInputRef}
                searchValue={customerModalSearch}
                onSearchValueChange={setCustomerModalSearch}
                onSearch={handleCustomerModalSearch}
                loading={customerModalLoading}
                error={customerModalError}
                results={customerResults}
                hasSearched={customerModalHasSearched}
                onSelectCustomer={handleCustomerSelect}
            />

            <PartInsightsModal
                isOpen={partInsightsItem != null}
                onClose={handleClosePartInsights}
                item={partInsightsItem}
                customer={customer}
                lastOrders={lastOrdersState}
                competition={competitionState}
            />

            <Modal
                isOpen={orderConfirmOpen}
                onClose={() => setOrderConfirmOpen(false)}
                className="m-4 max-w-lg"
            >
                <div className="p-6 sm:p-8">
                    <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                        Επιβεβαίωση αποστολής παραγγελίας
                    </h3>
                    <p className="mt-3 text-sm text-gray-600 dark:text-gray-300">
                        {pendingPriceRequestCount > 0
                            ? `Υπάρχουν ${pendingPriceRequestCount} εκκρεμή αιτήματα τιμών για αυτόν τον πελάτη στα «Αιτήματα τιμών». Θέλετε σίγουρα να υποβάλετε την παραγγελία;`
                            : "Δεν ήταν δυνατός ο έλεγχος των εκκρεμών αιτημάτων τιμών. Θέλετε σίγουρα να συνεχίσετε με την αποστολή της παραγγελίας;"}
                    </p>
                    <div className="mt-6 flex justify-end gap-2">
                        <button
                            type="button"
                            onClick={() => setOrderConfirmOpen(false)}
                            className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-50 dark:border-gray-700 dark:text-gray-200 dark:hover:bg-gray-800"
                        >
                            Ακύρωση
                        </button>
                        <button
                            type="button"
                            onClick={() => void handleConfirmSendOrder()}
                            disabled={basketController.sendingOrder}
                            className="rounded-lg bg-brand-500 px-4 py-2 text-sm font-medium text-white transition hover:bg-brand-600 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                            Ναι, αποστολή
                        </button>
                    </div>
                </div>
            </Modal>
        </div>
    );
}
