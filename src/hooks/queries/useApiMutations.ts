"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { PRICE_REQUEST_NOTIFICATIONS_QUERY_KEY, STOCK_REQUEST_NOTIFICATIONS_QUERY_KEY } from "@/lib/notifications";
import type {
    BasketAllRoutePayload,
    BasketInRoutePayload,
    BasketMassDeleteRoutePayload,
    BasketRequestPriceRoutePayload,
    BasketSubmitRoutePayload,
    BasketUpdateRoutePayload,
    CompanyStockRoutePayload,
    CreateRetailCustomerPayload,
    ItemForensicsRoutePayload,
    CustomerByTrdrRoutePayload,
    CustomerStatementRoutePayload,
    CustomerSalesRoutePayload,
    EndoBasketAddRoutePayload,
    EndoBasketSubmitRoutePayload,
    EndoPrioritySubmitRoutePayload,
    EndoListRoutePayload,
    EndoListUpdateQtyRoutePayload,
    ItemEditUpdatePayload,
    SetSimilarItemPayload,
    StockFeedbackRoutePayload,
    RequestedPriceUpdateRoutePayload,
    StockRequestListRoutePayload,
    StockRequestRoutePayload,
    StockRequestSubmitRoutePayload,
    SupplierBasketSubmitRoutePayload,
    StockRequestUpdateRoutePayload,
} from "@/lib/interface";
import {
    addItemToBasket,
    calculateBasketInvoiceTotal,
    deleteRequestedPriceRequests,
    deleteBasketItems,
    fetchAllClientBaskets,
    fetchBasketItems,
    fetchRequestedPriceRequests,
    requestBasketItemPrice,
    submitBasketOrder,
    updateRequestedPriceRequest,
    updateBasketItemQty,
} from "@/lib/api-client/basket";
import {
    addItemToEndoBasket,
    fetchEndoLists,
    submitEndoBasketOrder,
    submitEndoPriorityOrder,
    updateEndoListQty,
} from "@/lib/api-client/endo";
import {
    createRetailCustomer,
    fetchCustomerByTrdr,
    fetchCustomerStatement,
    fetchCustomerSales,
    searchCustomers,
} from "@/lib/api-client/customers";
import { searchSuppliers } from "@/lib/api-client/suppliers";
import {
    fetchStockFeedback,
    fetchCompanyStock,
    fetchItemForensics,
    fetchStockRequests,
    fetchPartCompetitionSales,
    fetchPartLastOrders,
    fetchEditableItem,
    requestStockQuantity,
    searchItems,
    searchItemsByTrdr,
    setSimilarItem,
    submitAnatrofOrder,
    submitSupplierBasketOrder,
    updateEditableItem,
    updateStockRequest,
} from "@/lib/api-client/items";
import type { PartInsightsRoutePayload } from "@/lib/part-insights";
export const useSearchCustomersMutation = () =>
    useMutation({
        mutationFn: searchCustomers,
    });

export const useCreateRetailCustomerMutation = () =>
    useMutation({
        mutationFn: (payload: CreateRetailCustomerPayload) =>
            createRetailCustomer(payload),
    });

export const useSearchSuppliersMutation = () =>
    useMutation({
        mutationFn: (search: string) => searchSuppliers(search),
    });

export const useFetchCustomerByTrdrMutation = () =>
    useMutation({
        mutationFn: (payload: CustomerByTrdrRoutePayload) =>
            fetchCustomerByTrdr(payload),
    });

export const useFetchCustomerStatementMutation = () =>
    useMutation({
        mutationFn: (payload: CustomerStatementRoutePayload) =>
            fetchCustomerStatement(payload),
    });

export const useFetchCustomerSalesMutation = () =>
    useMutation({
        mutationFn: (payload: CustomerSalesRoutePayload) =>
            fetchCustomerSales(payload),
    });

export const useSearchItemsMutation = () =>
    useMutation({
        mutationFn: (search: string) => searchItems(search),
    });

export const useSearchItemsByTrdrMutation = () =>
    useMutation({
        mutationFn: ({ search, trdr }: { search: string; trdr: string }) =>
            searchItemsByTrdr(search, trdr),
    });

export const useFetchPartLastOrdersMutation = () =>
    useMutation({
        mutationFn: (payload: PartInsightsRoutePayload) =>
            fetchPartLastOrders(payload),
    });

export const useFetchPartCompetitionSalesMutation = () =>
    useMutation({
        mutationFn: (payload: PartInsightsRoutePayload) =>
            fetchPartCompetitionSales(payload),
    });

export const useFetchEditableItemMutation = () =>
    useMutation({
        mutationFn: (key: string) => fetchEditableItem(key),
    });

export const useUpdateEditableItemMutation = () =>
    useMutation({
        mutationFn: (payload: ItemEditUpdatePayload) =>
            updateEditableItem(payload),
    });

export const useSetSimilarItemMutation = () =>
    useMutation({
        mutationFn: (payload: SetSimilarItemPayload) => setSimilarItem(payload),
    });

export const useFetchStockFeedbackMutation = () =>
    useMutation({
        mutationFn: (payload: StockFeedbackRoutePayload) =>
            fetchStockFeedback(payload),
    });

export const useFetchCompanyStockMutation = () =>
    useMutation({
        mutationFn: (payload: CompanyStockRoutePayload) =>
            fetchCompanyStock(payload),
    });

export const useFetchItemForensicsMutation = () =>
    useMutation({
        mutationFn: (payload: ItemForensicsRoutePayload) =>
            fetchItemForensics(payload),
    });

export const useRequestStockQuantityMutation = () =>
    useMutation({
        mutationFn: (payload: StockRequestRoutePayload) =>
            requestStockQuantity(payload),
    });

export const useFetchStockRequestsMutation = () =>
    useMutation({
        mutationFn: (payload: StockRequestListRoutePayload) =>
            fetchStockRequests(payload),
    });

export const useUpdateStockRequestMutation = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (payload: StockRequestUpdateRoutePayload) =>
            updateStockRequest(payload),
        onSuccess: () => {
            void queryClient.invalidateQueries({ queryKey: STOCK_REQUEST_NOTIFICATIONS_QUERY_KEY });
        },
    });
};

export const useSubmitAnatrofOrderMutation = () =>
    useMutation({
        mutationFn: (payload: StockRequestSubmitRoutePayload) =>
            submitAnatrofOrder(payload),
    });

export const useSubmitSupplierBasketOrderMutation = () =>
    useMutation({
        mutationFn: (payload: SupplierBasketSubmitRoutePayload) =>
            submitSupplierBasketOrder(payload),
    });

export const useFetchBasketItemsMutation = () =>
    useMutation({
        mutationFn: fetchBasketItems,
    });

export const useFetchAllClientBasketsMutation = () =>
    useMutation({
        mutationFn: (payload: BasketAllRoutePayload) =>
            fetchAllClientBaskets(payload),
    });

export const useAddItemToBasketMutation = () =>
    useMutation({
        mutationFn: (payload: BasketInRoutePayload) => addItemToBasket(payload),
    });

export const useUpdateBasketItemQtyMutation = () =>
    useMutation({
        mutationFn: (payload: BasketUpdateRoutePayload) =>
            updateBasketItemQty(payload),
    });

export const useDeleteBasketItemsMutation = () =>
    useMutation({
        mutationFn: (payload: BasketMassDeleteRoutePayload) =>
            deleteBasketItems(payload),
    });

export const useRequestPriceMutation = () =>
    useMutation({
        mutationFn: (payload: BasketRequestPriceRoutePayload) =>
            requestBasketItemPrice(payload),
    });

export const useFetchRequestedPriceRequestsMutation = () =>
    useMutation({
        mutationFn: () => fetchRequestedPriceRequests(),
    });

export const useUpdateRequestedPriceRequestMutation = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (payload: RequestedPriceUpdateRoutePayload) =>
            updateRequestedPriceRequest(payload),
        onSuccess: () => {
            void queryClient.invalidateQueries({ queryKey: PRICE_REQUEST_NOTIFICATIONS_QUERY_KEY });
        },
    });
};

export const useDeleteRequestedPriceRequestsMutation = () => {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (payload: BasketMassDeleteRoutePayload) =>
            deleteRequestedPriceRequests(payload),
        onSuccess: () => {
            void queryClient.invalidateQueries({ queryKey: PRICE_REQUEST_NOTIFICATIONS_QUERY_KEY });
        },
    });
};

export const useSubmitBasketOrderMutation = () =>
    useMutation({
        mutationFn: (payload: BasketSubmitRoutePayload) =>
            submitBasketOrder(payload),
    });

export const useCalculateBasketInvoiceTotalMutation = () =>
    useMutation({
        mutationFn: (payload: BasketSubmitRoutePayload) =>
            calculateBasketInvoiceTotal(payload),
    });

export const useAddItemToEndoBasketMutation = () =>
    useMutation({
        mutationFn: (payload: EndoBasketAddRoutePayload) =>
            addItemToEndoBasket(payload),
    });

export const useSubmitEndoBasketOrderMutation = () =>
    useMutation({
        mutationFn: (payload: EndoBasketSubmitRoutePayload) =>
            submitEndoBasketOrder(payload),
    });

export const useSubmitEndoPriorityOrderMutation = () =>
    useMutation({
        mutationFn: (payload: EndoPrioritySubmitRoutePayload) =>
            submitEndoPriorityOrder(payload),
    });

export const useFetchEndoListsMutation = () =>
    useMutation({
        mutationFn: (payload: EndoListRoutePayload) => fetchEndoLists(payload),
    });

export const useUpdateEndoListQtyMutation = () =>
    useMutation({
        mutationFn: (payload: EndoListUpdateQtyRoutePayload) =>
            updateEndoListQty(payload),
    });
