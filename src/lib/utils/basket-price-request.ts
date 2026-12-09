import type {
    BasketInRoutePayload,
    BasketMassDeleteRoutePayload,
    IBasketItem,
    ICustomerInfo,
    IItem,
    RequestedPriceUpdateRoutePayload,
} from "@/lib/interface";
import {
    getBasketItemApprovalStatus,
    getBasketItemBasePrice,
    getBasketItemQty,
} from "@/lib/utils/basket-helpers";
import {
    getCustomerBasketUnitPrice,
    shouldAutoApprovePriceRequest,
} from "@/lib/utils/customer-price-tier";
import { normalizeBasketId } from "@/lib/utils/price-requests";

type RequestPriceFn = (params: {
    BASKETID: string | number;
    NEW_PRICE: number;
}) => Promise<unknown>;

type ApproveRequestedPriceFn = (
    params: RequestedPriceUpdateRoutePayload
) => Promise<unknown>;

type DeleteBasketItemsFn = (
    params: BasketMassDeleteRoutePayload
) => Promise<unknown>;

type AddItemToBasketFn = (params: BasketInRoutePayload) => Promise<unknown>;

export async function submitBasketPriceRequest({
    item,
    customer,
    basketItem,
    newLineQuantity = 1,
    requestedPrice,
    requestPrice,
    approveRequestedPrice,
    branchCode,
    userId,
    deleteBasketItems,
    addItemToBasket,
    reloadBasketItem,
}: {
    item: IItem | null;
    customer: ICustomerInfo;
    basketItem?: IBasketItem;
    newLineQuantity?: number;
    requestedPrice: number;
    requestPrice: RequestPriceFn;
    approveRequestedPrice: ApproveRequestedPriceFn;
    branchCode: number;
    userId?: string;
    deleteBasketItems: DeleteBasketItemsFn;
    addItemToBasket: AddItemToBasketFn;
    reloadBasketItem: () => Promise<IBasketItem>;
}): Promise<void> {
    let activeBasketItem: IBasketItem;
    const autoApprove = item != null && shouldAutoApprovePriceRequest(item, customer, requestedPrice);

    if (!basketItem || (!autoApprove && getBasketItemApprovalStatus(basketItem) === "approved")) {
        const catalogUnitPrice = item
            ? getCustomerBasketUnitPrice(item, customer)
            : basketItem && getBasketItemBasePrice(basketItem);
        if (catalogUnitPrice == null) {
            throw new Error("Δεν βρέθηκε το είδος για το αίτημα τιμής.");
        }

        if (basketItem) {
            const basketId = String(basketItem.BASKETID ?? "").trim();
            if (!basketId) {
                throw new Error("Δεν βρέθηκε αναγνωριστικό γραμμής καλαθιού.");
            }
            await deleteBasketItems({
                basketIds: [basketId],
                tableAction: "USRCUST",
                method: "DELETE",
                s1Key: "1305",
            });
        }

        await addItemToBasket({
            TRDR: customer.TRDR,
            MTRL: Number(item?.MTRL ?? basketItem?.MTRL),
            QTY: basketItem ? Math.max(1, getBasketItemQty(basketItem)) : newLineQuantity,
            PRICE_ERP: catalogUnitPrice,
            PRICE_REQ: requestedPrice,
            BRANCH: branchCode,
            TRD_BRANCH: Number(customer.TRDBRANCH) > 0 ? Number(customer.TRDBRANCH) : 0,
            APPUSER_ID: userId,
        });
        activeBasketItem = await reloadBasketItem();
    } else {
        activeBasketItem = basketItem;
    }

    const basketId = normalizeBasketId(activeBasketItem.BASKETID);

    if (autoApprove && basketId != null) {
        try {
            await approveRequestedPrice({
                action: "APPROVE_WITH_PRICE",
                basketId,
                paschaPrice: requestedPrice,
            });
        } catch {
            // Continue with the standard price-request flow if auto-approval is unavailable.
        }
    }

    await requestPrice({
        BASKETID: activeBasketItem.BASKETID,
        NEW_PRICE: requestedPrice,
    });
}
