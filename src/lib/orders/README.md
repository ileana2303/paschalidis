# Order submission (SoftOne setData)

Three independent document flows, one folder each. Nothing is shared except the
setData envelope, the POST helper and MASS_DELETE.

| Flow | Route | Folder | S1 route env | TABLE_ACTION | Documents |
|---|---|---|---|---|---|
| Ενδοδιακίνηση Ανταλλακτικών | `POST /api/orders/endo` | `endo/` | `S1_ENDO_ENDPOINT` | `ENDO` | one **per supplying/requesting branch pair** |
| Priority Ενδοδιακίνηση | `POST /api/orders/endo/priority` | `endo/` | `S1_ENDO_ENDPOINT` | — | one **per submitted line**, without an ENDO basket row |
| Καλάθι Πελάτη | `POST /api/orders/basket` | `customer-basket/` | `S1_BASKET_ENDPOINT` | `USRCUST` | one per basket |
| Αιτήματα Αποθέματος | `POST /api/orders/anatrof` | `anatrof/` | `S1_ANATROF_ENDPOINT` | `ANATROF` | one per request list |
| Καλάθια Προμηθευτών | `POST /api/orders/supplier-basket` | `supplier-basket/` | `S1_SUPPLIER_BASKET_ENDPOINT` | `COMPANY STOCK` | one PURDOC per supplier basket |

Every `S1_*_ENDPOINT` falls back to `S1_ENDPOINT` when unset, so a single-route
installation keeps working.

## Where to look when debugging

Each flow has exactly three files:

1. `*-constants.ts` - every fixed ("σταθερό") value, S1 route env key, log label.
2. `build-*-payload.ts` - the **complete setData JSON**. Pure function: no env
   reads, no branch lookups. What you read here is what SoftOne receives.
3. `submit-*-order.ts` - resolves the branch-dependent values, builds the
   document and posts it. Flows with a confirmed table action then run
   MASS_DELETE / LINK_S1 followed by MASS_DELETE / DELETE so the source rows
   cannot remain in their lists.

Every request logs the outgoing payload (clientID masked) and the returned S1 id
under the flow's log label, e.g.:

```
[orders/endo] setData -> https://... (S1_ENDO_ENDPOINT) {"service":"setData",...}
[orders/endo] setData ok, S1 id 400123
[orders/endo] MASS_DELETE LINK_S1 ENDO basketIds=20435 S1_KEY=400123
```

## Branch-driven values

`lib/auth/branches.ts` is the single source of truth:

Branch code `1000` is Κασομούλη (there is no `1001`; the SoftOne stock columns
are still named `YP1000` / `THESI1000`).

| Branch | TRDBRANCH | Invoice SERIES | Retail receipt SERIES | ENDO comment label |
|---|---|---|---|---|
| 1000 Κασομούλη | 15 | 7002 | 7003 | Κασομούλη |
| 1006 Λ. Αθηνών | 13 | 17002 | 17003 | Λ.Αθηνών |
| 1007 Λ. Μεσογείων | 14 | 27002 | 27003 | Λ.Μεσογείων |

ENDO ignores the SERIES column: it always sends the fixed `7004|πΔ` + `TAXSERIES πΔ`.

## TRDR / TRDBRANCH per flow

| Flow | TRDR | TRDBRANCH |
|---|---|---|
| ENDO | `8674` ΠΑΣΧΑΛΙΔΗΣ, fixed | **requesting** branch (the branch that asked for the items) |
| Customer basket invoice | the customer | the customer's basket `TRD_BRANCH` (`0` when unavailable) |
| Customer basket receipt | `11643`, fixed | the customer's basket `TRD_BRANCH` (`0` when unavailable) |
| ANATROF | `8674` ΠΑΣΧΑΛΙΔΗΣ, fixed | **requesting** branch |

Customer, ANATROF, and ENDO documents are all created with `SALDOC.VARCHAR02 = S1`
so they enter the Picking List lifecycle. A customer order must include its
submitting branch; there is no fallback branch.

For customer baskets, invoice comments are `ΠΑΡΑΓΓΕΛΙΑ ΧΟΝΔΡΙΚΗΣ B2B`. Receipt comments are
`ΠΑΡΑΓΓΕΛΙΑ ΛΙΑΝΙΚΗΣ Α/Α<customer TRDR> - <customer name>`, with the name suffix added
when available. The submitted TRDR is `11643`.

## ENDO specifics

- `SERIES 7004|πΔ`, `TAXSERIES πΔ`, `PAYMENT 1011`, `TRUCKS 2`, `SHIPKIND 1007`,
  `SOCASH 3800` are fixed for every document (`endo-constants.ts`).
- `SERIESNUM` is never sent: SoftOne auto-numbers series 7004 for ENDO, Priority and
  ANATROF. Writing our own numbers into it collides with the auto-number.
- `COMMENTS` = `ΕΝΔΟΔΙΑΚΙΝΗΣΗ Νο<basketId> ΑΠΟ <source label> (<source>) ΠΡΟΣ <dest label> (<dest>)[ ΓΙΑ ΠΕΛΑΤΗ <name>]`; Priority uses `PRIORITY ΕΝΔΟΔΙΑΚΙΝΗΣΗ Νο<reserved basketId> ...` and ANATROF `ΑΝΑΤΡΟΦΟΔΟΣΙΑ Νο<basketId> ΑΠΟ ... (<source>) ΠΡΟΣ ... (<dest>)`
  (`endo-comments.ts`).
- Each line carries two branches, straight from the ENDO row:
  `supplyingBranch` (row `BRANCH`, holds and sends the items) and
  `requestingBranch` (row `TO_BRANCH`, asked for them).
- `TRDBRANCH` = TRDBRANCH of the **requesting** branch.
- `BRANCHSEC` / `WHOUSESEC` = the **supplying** branch. The supplying branch's
  setData clientID is used too.
- Example - 1000 is logged in and asks 5 pieces from 1006:
  `TRDBRANCH 15` (=1000), `BRANCHSEC 1006`, `WHOUSESEC 1006`,
  `COMMENTS ... ΑΠΟ Λ.Αθηνών ΣΕ Κασομούλη 1006-->1000`.
- `TRDR` is `8674` (ΠΑΣΧΑΛΙΔΗΣ) for every document.
- `CCCEXTUSER` = username of the logged-in user.

### Priority ENDO

- Creates the SoftOne document directly; it does not call `NOW_ENDO_INSERT`,
  create incoming/outgoing requests, or run `MASS_DELETE` / `LINK_S1`.
- `SALDOC.BRANCH`, `MTRDOC.BRANCHSEC`, `WHOUSESEC`, and `WHOUSE` all use the
  **requesting** branch, as does the branch-specific setData clientID.
- The supplying branch is retained in `COMMENTS` to identify where the selected
  stock is coming from.

## ANATROF specifics

- `TRDBRANCH` = TRDBRANCH of the **requesting** branch.
- `SALDOC.BRANCH`, `BRANCHSEC`, `WHOUSESEC`, and `WHOUSE` are fixed to `1006`
  (L. Athinon), which is the sole supplying branch for replenishment.
- Branch `1006` selects the setData clientID. The document always uses
  `SERIES 7004|πΔ`, `TAXSERIES πΔ`, and `SOCASH 1005`.
- `COMMENTS` identifies fixed supplying branch `1006` and the requesting branch.
- `REMARKS` = free-text notes entered in the replenishment summary.
- `CCCEXTUSER` = username of the logged-in user.

## Supplier basket specifics

- Creates one `PURDOC` for all lines belonging to the same supplier basket.
- `PURDOC.TRDR` = the supplier `TRDR` returned by `ANTROF_LIST`.
- `PURDOC.SERIES 2021|ΠΑΡ`, `TAXSERIES ΠΑΡ` and `BRANCH 1000|Εδρα` are fixed.
- `MTRDOC.BRANCHSEC` / `WHOUSESEC` and the setData clientID use the logged-in
  branch.
- `SODTYPE`, `MTRDOC.TRUCKS` and `ITELINES.PRICE` are only included when the
  caller provides actual values. No defaults are inferred for them.
- After SoftOne returns the PURDOC id, the submitted rows are linked and cleared
  with `MASS_DELETE / LINK_S1` and `TABLE_ACTION COMPANY STOCK`.

## SoftOne clientID configuration

Configure one server-side client ID per branch with
`S1_CLIENT_ID_1000`, `S1_CLIENT_ID_1006`, and `S1_CLIENT_ID_1007`.
`S1_CLIENT_ID` is the fallback and the default for calls without a branch.
Use branch credentials authorized for the SoftOne operations that branch performs.

`getSoftOneClientID(branch)` in `src/lib/softone.ts` uses the same configuration
for `SqlData`, `getData`, and `setData`. Basket history uses the Athens credential
for `ALL_BASKET_HISTORY`, which reads all branches.
