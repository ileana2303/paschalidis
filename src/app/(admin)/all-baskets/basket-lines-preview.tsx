"use client";

import { useCallback, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import ItemCodeBadge from "@/components/ui/item-code-badge";
import ItemForensicsButton from "@/components/stock/item-forensics-button";
import ItemForensicsDrawer from "@/components/stock/item-forensics-drawer";
import { LINE_DETAILS_HEADER } from "@/components/ui/line-details";
import { fetchBasketItems } from "@/lib/api-client/basket";
import { useCan } from "@/hooks/usePermissions";
import type { IBasketItem } from "@/lib/interface";
import { Loader2 } from "@/lib/icons/lucide";
import { getBasketItemEffectivePrice } from "@/lib/utils/basket-helpers";
import { formatEuro } from "@/lib/utils/number";

const BASKET_LINE_GRID =
  "grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-3 sm:grid-cols-[minmax(8rem,12rem)_minmax(0,1fr)_auto_minmax(6rem,auto)]";
const STATUS_CLASS =
  "border-t border-gray-200 px-4 py-3 text-sm text-gray-500 dark:border-gray-800 dark:text-gray-400";

export default function BasketLinesPreview({
  id,
  trdr,
  branch,
  username,
}: {
  id: string;
  trdr: string;
  branch: string;
  username?: string;
}) {
  const can = useCan();
  const [selectedForensicsItem, setSelectedForensicsItem] = useState<IBasketItem | null>(null);
  const closeForensicsDrawer = useCallback(() => setSelectedForensicsItem(null), []);
  const { data, error, isPending, refetch, isFetching } = useQuery({
    queryKey: ["all-baskets-lines", username, trdr],
    queryFn: () => fetchBasketItems({ trdr }),
    retry: false,
  });

  return (
    <div id={id} className="bg-white dark:bg-gray-900" aria-busy={isFetching}>
      {isPending ? (
        <p role="status" className={`flex items-center gap-2 ${STATUS_CLASS}`}>
          <Loader2 aria-hidden="true" className="size-4 animate-spin" />
          Φόρτωση γραμμών καλαθιού…
        </p>
      ) : error ? (
        <div className={`flex flex-wrap items-center gap-2 ${STATUS_CLASS}`}>
          <p role="alert">Αποτυχία φόρτωσης γραμμών καλαθιού.</p>
          <button
            type="button"
            onClick={() => void refetch()}
            disabled={isFetching}
            className="font-semibold text-brand-600 underline disabled:opacity-50 dark:text-brand-300"
          >
            Δοκιμή ξανά
          </button>
        </div>
      ) : !data?.rows.length ? (
        <p className={STATUS_CLASS}>Δεν υπάρχουν διαθέσιμες γραμμές ειδών.</p>
      ) : (
        <>
          <div className={`${BASKET_LINE_GRID} ${LINE_DETAILS_HEADER} px-4`}>
            <span className="hidden sm:block">Κωδικός</span>
            <span className="hidden sm:block">Όνομα</span>
            <span className="sm:hidden">Κωδικός · Όνομα</span>
            <span className="w-16 text-right">Ποσότητα</span>
            <span className="w-20 text-right sm:w-auto">Τιμή</span>
          </div>
          <ul className="divide-y divide-gray-100 dark:divide-gray-800">
            {data.rows.map((line, index) => {
              const code = line.ITEM_CODE || line.CODE;

              return (
                <li
                  key={`${line.BASKETID}-${index}`}
                  className={`${BASKET_LINE_GRID} gap-y-1 px-4 py-2 transition-colors hover:bg-gray-50 dark:hover:bg-white/[0.03]`}
                >
                  {can("statistics") && String(line.MTRL ?? "").trim() ? (
                    <ItemForensicsButton
                      code={code}
                      wrapCode
                      onClick={() => setSelectedForensicsItem(line)}
                    />
                  ) : (
                    <span className="flex min-w-0 items-center gap-1.5">
                      <ItemCodeBadge code={code} wrap />
                    </span>
                  )}
                  <p className="col-span-3 row-start-2 break-words text-xs leading-5 text-gray-600 sm:col-span-1 sm:row-start-auto sm:text-sm dark:text-gray-300">
                    {line.NAME || line.ITEM_DESCR || "—"}
                  </p>
                  <span className="col-start-2 row-start-1 w-16 text-right text-base font-bold tabular-nums text-brand-700 sm:col-start-auto sm:row-start-auto dark:text-brand-300">
                    {line.QTY || "0"}
                  </span>
                  <span className="col-start-3 row-start-1 w-20 whitespace-nowrap text-right text-sm font-semibold tabular-nums text-gray-700 sm:col-start-auto sm:row-start-auto sm:w-auto dark:text-gray-200">
                    {formatEuro(getBasketItemEffectivePrice(line))}
                  </span>
                </li>
              );
            })}
          </ul>
        </>
      )}
      {selectedForensicsItem && can("statistics") && (
        <ItemForensicsDrawer
          key={`${selectedForensicsItem.MTRL}-${selectedForensicsItem.BRANCH || branch}`}
          item={{
            MTRL: String(selectedForensicsItem.MTRL).trim(),
            CODE: selectedForensicsItem.ITEM_CODE || selectedForensicsItem.CODE,
            NAME: selectedForensicsItem.NAME || selectedForensicsItem.ITEM_DESCR || "",
          }}
          days={1}
          branch={String(selectedForensicsItem.BRANCH || branch).trim()}
          onClose={closeForensicsDrawer}
        />
      )}
    </div>
  );
}
