# SoftOne SqlData requests

This table lists every **SqlData** call in the app (`service: "SqlData"`) and the **SqlName** sent to SoftOne. The **Request** column is the app entry point (HTTP route and method). When one route uses more than one SqlName, each pair gets its own row.

Generated from `src/` as of the current codebase.

## SqlData requests

| Request | SqlName |
| --- | --- |
| `GET /api/basket-history` | `ALL_BASKET_HISTORY` |
| `POST /api/basket/all` | `BASKET_OUT_L_BRANCH` |
| `POST /api/basket/items` | `BASKET_OUT` |
| `POST /api/basket/items` (optional `stockBranch`; per item) | `ITEM_SEARCH` |
| `POST /api/basket/add-item` | `BASKET_IN` |
| `POST /api/basket/update-item` | `BASKET_UPDATE` |
| `POST /api/basket/request-price` | `BASKET_REQUESTED_PRICE` |
| `POST /api/basket/requested-prices` | `TO_APROVE` |
| `PATCH /api/basket/requested-prices` (`action: APPROVE`) | `APPROVAL` |
| `PATCH /api/basket/requested-prices` (`action: APPROVE_WITH_PRICE`) | `APPROVED_W_PRICE` |
| `DELETE /api/basket/delete-items` | `MASS_DELETE` |
| `DELETE /api/basket/requested-prices` | `MASS_DELETE` |
| `POST /api/base-price-pur` | `BASE_PRICE_PUR_LIST` |
| `POST /api/base-price-pur/items` | `BASE_PRICE_ITEM_LIST_FINDOC` |
| `POST /api/base-price-pur/apply` | `PRICES_APPLY_FINDOC` |
| `POST /api/customers/search` | `BCUSTOMERS` |
| `POST /api/customers/by-trdr` | `BCUSTOMERS` |
| `POST /api/customers/statement` | `CUSTOMER_STATEMENT` |
| `POST /api/customers/sales` | `SALES_PER_TRDR` |
| `POST /api/endo/basket/add-item` | `NOW_ENDO_INSERT` |
| `POST /api/endo/lists` (`scope` includes requested) | `ENDO_LIST_ESO` |
| `POST /api/endo/lists` (`scope` includes received) | `ENDO_LIST_EXO` |
| `PATCH /api/endo/lists` | `NOW_ENDO_UPD_QTY` |
| `POST /api/items/search` (with `trdr`) | `SEARCH_PARTS_PER_TRDR` |
| `POST /api/items/search` (without `trdr`) | `ITEM_SEARCH` |
| `POST /api/items/company-stock` | `SALES_PASCHA` |
| `POST /api/items/stock-feedback` | `SALES_PASCHA` |
| `POST /api/items/forensics` | `SALES_PASCHA_ITEM` |
| `POST /api/items/request-stock` | `ANTROF_INSERT` |
| `POST /api/items/stock-requests` | `ANTROF_LIST` |
| `PATCH /api/items/stock-requests` | `ANATROF_UPDATE` |
| `POST /api/items/last-orders` | `LAST_ORDERS_TRDR_MTRL` |
| `POST /api/items/competition` | `LIST_ANTAGONISMOS` |
| `POST /api/items/set-similar` (allocate new similar group) | `NEXT_CODE1` |
| `POST /api/orders/basket` (link lines after `setData`) | `MASS_DELETE` |
| `POST /api/orders/endo` (verify pending lines) | `ENDO_LIST_EXO` |
| `POST /api/orders/endo` (link lines after `setData`) | `MASS_DELETE` |
| `POST /api/orders/endo/priority` (load active picking rows) | `PICKING_LIST_TO_DO` |
| `POST /api/orders/endo/priority` (link lines after `setData`) | `MASS_DELETE` |
| `POST /api/orders/anatrof` (link lines after `setData`) | `MASS_DELETE` |
| `POST /api/orders/supplier-basket` (link lines after `setData`) | `MASS_DELETE` |
| `POST /api/picking-list` (no `status` filter) | `PICKING_LIST_TO_DO` |
| `POST /api/picking-list` (with `status` filter) | `PICKING_W_FILTER` |
| `POST /api/price-tiers` | `TIER_AUTO_EXEC` |
| `POST /api/price-tiers` | `TIER_LIST_ALL` |
| `POST /api/price-tiers/auto-exec` | `TIER_AUTO_EXEC` |
| `POST /api/price-tiers/groups` | `TIER_TRDPGROUP` |
| `POST /api/price-tiers/customers` | `BCUSTOMERS_BY_GROUP` |
| `POST /api/price-tiers/save` | `TIER_SAVE` |
| `POST /api/price-tiers/assign` | `TIER_SET_TO_CUSTOMER` |
| `POST /api/suppliers/search` | `SUPPLIERS` |

## Planned SqlNames (not wired yet)

Documented in `src/lib/base-price-pur/README.md` for future purchase-price flows:

| Intended use | SqlName |
| --- | --- |
| Mark document seen / dismiss without changing prices | `FINDOC_MARK` |
| Sync `MTRL.CCCBASEPRICE` from history before list load | `AKK_SP_SYNC_BASEPRICE` |

## Other SoftOne services (no SqlName)

These app requests talk to SoftOne but do **not** use `SqlData` / `SqlName`:

| Request | SoftOne `service` / mechanism |
| --- | --- |
| `POST /api/auth/login` | Custom login endpoint (`S1_LOGIN_ENDPOINT`) |
| `GET /api/basket-history/orders/[findoc]` | `getData` (`OBJECT: SALDOC`) |
| `GET /api/customers/statement/document` | `getData` (`OBJECT: SALDOC`) |
| `POST /api/customers/retail` | `setData` |
| `POST /api/items/edit` (load) | `getData` (`OBJECT: ITEM`) |
| `PATCH /api/items/edit` | `setData` (`OBJECT: ITEM`) |
| `POST /api/items/set-similar` (apply group to items) | `setData` (`OBJECT: ITEM`) |
| `GET /api/picking-list` | `getData` (`OBJECT: SALDOC` / `ITELINES`) |
| `PATCH /api/picking-list` | `setData` (`OBJECT: SALDOC`) |
| `PUT /api/picking-list` | `setData` (`OBJECT: SALDOC` / `ITELINES`) |
| `DELETE /api/picking-list` | `delData` (`OBJECT: SALDOC`) |
| `POST /api/orders/basket` | `setData` (+ `MASS_DELETE` above) |
| `POST /api/orders/basket/calculate` | `calculate` |
| `POST /api/orders/endo` | `setData` (+ SqlData above) |
| `POST /api/orders/endo/priority` | `setData` (+ SqlData above) |
| `POST /api/orders/anatrof` | `setData` (+ `MASS_DELETE`) |
| `POST /api/orders/supplier-basket` | `setData` (+ `MASS_DELETE`) |
| `POST /api/suffix-management` | `SiteData.SUFIX/getlist` |
| `PATCH /api/suffix-management` | `SiteData.SUFIX/savesufix` |
| `POST /api/supplier-price-catalog/batch/open` | Batch API (`openBatch`) |
| `POST /api/supplier-price-catalog/batch/save` | Batch API (`savePrices`) |
| `POST /api/supplier-price-catalog/batch/close` | Batch API (`closeBatch`) |
| `GET` / `POST` / `PATCH` `/api/users` | Dedicated user endpoints |
| `GET` / `POST` / `DELETE` `/api/users/permissions` | Dedicated permission endpoints |

`POST /api/auth/logout` and `POST /api/supplier-price-catalog/upload` do not call SoftOne SqlData.