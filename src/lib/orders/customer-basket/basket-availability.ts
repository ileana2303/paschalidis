import type { BasketItemsPayload, IItem } from "@/lib/interface";
import { parseJsonWithEncodingFallback, postSoftOne } from "@/lib/softone";
import { parseSoftOneNumber } from "@/lib/utils/number";

type StockItem = { MTRL?: string; CODE?: string; ITEM_CODE?: string };

export function fetchCustomerBasket(clientID: string, trdr: string) {
    const payload: BasketItemsPayload = {
        service: "SqlData",
        clientID,
        appId: "1305",
        SqlName: "BASKET_OUT",
        TRDR: trdr,
    };
    return postSoftOne(payload);
}

export async function fetchBasketStock(
    clientID: string,
    items: readonly StockItem[],
    branch: string
): Promise<Map<number, number | null>> {
    const codes = new Map<number, string>();
    for (const item of items) {
        const mtrl = Number(item.MTRL);
        const code = String(item.ITEM_CODE || item.CODE || "").trim();
        if (mtrl > 0 && code && !codes.has(mtrl)) codes.set(mtrl, code);
    }

    const entries = Array.from(codes);
    const stock = new Map<number, number | null>();
    for (let offset = 0; offset < entries.length; offset += 6) {
        await Promise.all(entries.slice(offset, offset + 6).map(async ([mtrl, code]) => {
            try {
                const response = await postSoftOne({
                    service: "SqlData",
                    clientID,
                    appId: "1305",
                    SqlName: "ITEM_SEARCH",
                    part: code,
                });
                if (!response.ok) return;

                const data = await parseJsonWithEncodingFallback(response) as {
                    success?: boolean;
                    rows?: IItem[];
                };
                const item = data?.success !== false && Array.isArray(data?.rows)
                    ? data.rows.find((row) => Number(row.MTRL) === mtrl)
                    : undefined;
                const value = parseSoftOneNumber(item?.[`YP${branch}` as keyof IItem]);
                stock.set(mtrl, value == null ? null : Math.max(0, Math.floor(value)));
            } catch {
                // Keep the basket usable when a stock lookup fails. The line stays unselectable.
                stock.set(mtrl, null);
            }
        }));
    }
    return stock;
}
