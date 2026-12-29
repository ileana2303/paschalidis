// sqlCustomerSEARCH :: Search customers for customer selection in search parts page.
export interface ISupplierRow {
    TRDR: string;
    CODE: string;
    NAME: string;
    AFM: string;
}

export interface SupplierSearchRoutePayload {
    search: string;
}

export interface SuppliersSqlPayload {
    service: "SqlData";
    clientID: string;
    appId: "1305";
    SqlName: "SUPPLIERS";
    SEARCH: string;
}

export interface SupplierSearchResponse extends ApiResponse<ISupplierRow> {}

export interface ICustomerInfo {
    TRDR: string;
    TRDBRANCH?: string | number;
    CODE: string;
    NAME: string;
    EMAIL: string;
    AFM: string;
    MAIN_ADDRESS: string;
    MAIN_CITY: string;
    PRICE_TIER: string;
    TRDPGROUP?: string;
    GROUP_CODE?: string;
    GROUP_NAME?: string;
    NUMBER_OF_BRANCHES: string;
    YPOLOIPO: string;
    INDEX_SEARCH: string;
    IS_RETAIL_CUSTOMER?: boolean;
}

export type CustomerSearchMode = "general" | "code" | "afm";

export interface CustomerSearchPayload {
    search: string;
    mode?: CustomerSearchMode;
}

export interface CustomerStatementRoutePayload {
    trdr: string;
    /** First statement date, formatted as YYYYMMDD for SoftOne. */
    from: string;
}

/**
 * CUSTOMER_STATEMENT row. SoftOne sends every value as text and omits NULL
 * fields entirely, so every key is optional. AA = 0 is the carry-over row.
 */
export interface CustomerStatementRow {
    AA?: string;
    FINDOC?: string;
    IMEROMINIA?: string;
    PARASTATIKO?: string;
    SEIRA?: string;
    SEIRA_PERIGRAFI?: string;
    TYPOS_KINISIS?: string;
    COMMENTS?: string;
    XREOSI?: string;
    PISTOSI?: string;
    YPOLOIPO?: string;
    [key: string]: string | undefined;
}

export interface CustomerStatementResponse extends ApiResponse<CustomerStatementRow> {
    error?: string;
}

/** Wholesale order (SALDOC) read with getData for a statement movement. */
export interface CustomerStatementDocumentHeader {
    findoc: string;
    fincode: string;
    trnDate: string;
    series: string;
    payment: string;
    branch: string;
    comments: string;
    netAmount: string;
    vatAmount: string;
    totalAmount: string;
}

export interface CustomerStatementDocumentLine {
    lineNumber: string;
    mtrl: string;
    code: string;
    description: string;
    quantity: string;
    price: string;
    discountPercent: string;
    lineValue: string;
    comment: string;
}

export interface CustomerStatementDocumentResponse {
    success: boolean;
    message?: string;
    header?: CustomerStatementDocumentHeader;
    lines: CustomerStatementDocumentLine[];
}

export interface CustomerSalesRoutePayload {
    trdr: string;
    /** Window in days, 1–720 (SoftOne caps larger values at 720). */
    days: number;
}

/** SALES_PER_TRDR row: one line per item movement, all values as text. */
export interface CustomerSalesRow {
    TRNDATE?: string;
    MTRL?: string;
    ITEM_CODE?: string;
    ITEM_DESCR?: string;
    MTRGROUP?: string;
    GROUP_CODE?: string;
    GROUP_NAME?: string;
    ZB2B_CODE?: string;
    QTY?: string;
    PRICE?: string;
    VALUE?: string;
    MAGAZI?: string;
    [key: string]: string | undefined;
}

export interface CustomerSalesResponse extends ApiResponse<CustomerSalesRow> {
    error?: string;
}

export interface CreateRetailCustomerPayload {
    branch: string;
    name: string;
    phone: string;
    address: string;
    zip: string;
    city: string;
}

export interface CreateRetailCustomerResponse {
    success: boolean;
    id?: string;
    message?: string;
}

// SEARCH ITEM :: Search items without customer - no basket info.
export interface IItem {
    MTRL: string;
    ITEM_CODE: string;
    ITEM_OMOIO: string;
    CODE1_0: string;
    ITEM_CODE2: string;
    ITEM_DESCR: string;
    MNF_DESCR: string;

    // Item group - returned by SEARCH_PARTS_PER_TRDR (drives the tier for the selected TRDR).
    GROUP_NAME?: string;
    GROUP_CODE?: string;
    MTRGROUP?: string;

    SUFIX: string;
    SUFIX_NAME: string;
    ZGROUP_CODE: string;
    ZB2B_CODE: string;
    SUFIX_SUPPLIER: string;
    SUGGESTED_TRDR: string;
    SUGGESTED_TRDR_CODE: string;
    SUGGESTED_TRDR_NAME: string;
    SUFIX_NEEDS_EXTRA: string;

    STATUS_LABEL: string;
    STATUS_NOW: string;
    STATUS_MOBILE: string;

    YP1000: string;
    THESI1000: string;
    YP1006: string;
    THESI1006: string;
    YP1007: string;
    THESI1007: string;
    YP1008: string;

    TOTAL_AVAIL: string;
    ONGOING: string;
    NET_QTY_AVAILABLE: string;

    RES1000: string;
    RES1006: string;
    RES1007: string;
    RES_TOTAL: string;

    END1000: string;
    END1006: string;
    END1007: string;
    END_TOTAL: string;

    SoOrdered: string;
    SoReserved: string;

    DATE_XN?: string;
    DATE_SPR?: string;

    BasketReserved: string;

    PRICE_WHOLE: string;
    PRICE_RETAIL: string;
    PRICEW01: string;
    PRICEW02: string;
    PRICEW03: string;
    PRICEW04: string;
    PRICEW05: string;
    PRICER01?: string;
    PRICER02?: string;
    PRICER03?: string;
    PRICER04?: string;
    PRICER05?: string;
    CCCPRICEW13: string;
    CCCPRICEW14: string;
    CCCPRICEW15: string;
    CCCPRICEW16: string;
    CCCPRICEW17: string;
    STANDCOST: string;
    SUFIX_PCT01: string;
    SUFIX_PCT02: string;
    SUFIX_PCT03: string;
    SUFIX_PCT04: string;
    SUFIX_PCT05: string;
    PRICE_MESSAGE: string;
    FINAL_CUSTOMER_PRICE_BASED_ON_TIER?: string;
    LOCATED_TIER?: string;

    BASKET_QTY: string;
    BASKET_DATE: string;
    BASKET_REQ_PRICE: string;
    BASKET_ERP_PRICE: string;
}

// SEARCH_PARTS_PER_TRDR :: Search items with selected customer - includes basket info.
export interface IItemTRDR extends IItem {
    TRDR?: string;
    GROUP_NAME?: string;
    GROUP_CODE?: string;
    MTRGROUP?: string;
    FINAL_CUSTOMER_PRICE_BASED_ON_TIER?: string;
    LOCATED_TIER?: string;
    DATE_XN: string;
    DATE_SPR: string;
    BasketReserved: string;
    BASKET_QTY: string;
    BASKET_DATE: string;
    BASKET_REQ_PRICE: string;
    BASKET_ERP_PRICE: string;
}

export type ItemEditValue = string | number | boolean | null;
export type ItemEditFields = Record<string, ItemEditValue>;

export interface ItemEditLoadResponse {
    success: boolean;
    message?: string;
    key?: string;
    item?: ItemEditFields;
    itemExtra?: ItemEditFields;
}

export interface ItemEditUpdatePayload {
    key: string;
    fields?: ItemEditFields;
    itemExtra?: ItemEditFields;
    bulkDescriptionEdit?: true;
}

export interface ItemEditSaveResponse {
    success: boolean;
    id?: string | number;
    message?: string;
}

export interface SimilarItemGroup {
    code1: string;
    apvCode: string;
}

export interface SimilarItemTarget {
    mtrl: string;
    currentGroup: SimilarItemGroup;
}

export interface SetSimilarItemPayload {
    referenceMtrl: string;
    group: SimilarItemGroup;
    items: SimilarItemTarget[];
    allowReassign: boolean;
}

export interface SimilarItemResult {
    mtrl: string;
    status: "updated" | "unchanged" | "failed";
    currentGroup?: SimilarItemGroup;
    message?: string;
}

export interface SetSimilarItemResponse {
    success: boolean;
    message?: string;
    group: SimilarItemGroup;
    items: SimilarItemResult[];
}

// BASKET_OUT :: Basket items for a selected customer.
export interface IBasketItem {
    BASKETID: string;
    orderStock?: { branch: string; available: number | null };
    discountOriginalPrice?: number;
    TRDR: string;
    MTRL: string;
    QTY: string;
    TOTAL_QTY?: string;
    PRICE_ERP: string;
    PRICE_REQ: string;
    BRANCH: string;
    TRD_BRANCH: string;
    IS_APROVED: string;
    APPUSER_ID: string;
    BASKET_DATE: string;
    INS_DATE: string;
    MAX_INS_DATE?: string;
    COMPANY: string;
    CODE: string;
    NAME: string;
    CODE2: string;
    CUST_NAME: string;
    BASKET_QTY?: string | number;
    BASKET_ERP_PRICE?: string | number;
    BASKET_REQ_PRICE?: string | number;
    BargainStatus?: string | number;
    ITEM_CODE?: string;
    ITEM_DESCR?: string;
}

export interface IBasket {
    items: IBasketItem[];
    totalcount: number;
}

export interface BasketResponse {
    success: boolean;
    message?: string;
    totalcount: number;
    rows: IBasketItem[];
}

export interface BasketAllRoutePayload {
    search?: string;
    page?: number;
    pageSize?: number;
    branch?: string | number;
}

//BASKET_OUT LIST :: List of customers with basket info.
interface BasketAllCustomerGroup {
    TRDR?: string | number;
    CUSTOMER_CODE?: string;
    CUSTOMER_NAME?: string;
    AFM?: string;
    TRDPGROUP?: string | number;
    GROUP_CODE?: string;
    GROUP_NAME?: string;
    YPOLOIPO?: string | number;
    TOT_QTY?: string | number;
    TOTAL_VALUE?: string | number;
    BASKETROWS?: string | number;
    MINDATE?: string;
    MAXDATE?: string;
    MIN_ORA?: string;
    MAX_ORA?: string;
    BRANCHES?: string | number;
    CODE?: string;
    NAME?: string;
    CUST_NAME?: string;
    totalcount?: number;
    basketTotal?: string | number;
    rows?: Array<Partial<IBasketItem>>;
    items?: Array<Partial<IBasketItem>>;
}

export interface BasketAllResponse {
    success: boolean;
    message?: string;
    totalcount: number;
    page?: number;
    pageSize?: number;
    rows: BasketAllCustomerGroup[] | Array<Partial<IBasketItem>>;
}

export interface BasketItemsRoutePayload {
    trdr: string;
    stockBranch?: string;
}

export interface BasketItemsPayload {
    service: "SqlData";
    clientID: string;
    appId: "1305";
    SqlName: "BASKET_OUT";
    TRDR: string;
}

export interface BasketInRoutePayload {
    TRDR: string | number;
    MTRL: number;
    QTY: number;
    PRICE_ERP: number;
    PRICE_REQ?: number;
    BRANCH?: number;
    TRD_BRANCH?: number;
    COMPANY?: number;
    APPUSER_ID?: string;
}

export interface BasketRequestPriceRoutePayload {
    BASKETID: string | number;
    NEW_PRICE: number;
}

// BASKET_IN :: Payload for adding an item to the basket.
export interface BasketInPayload {
    service: "SqlData";
    clientID: string;
    appId: "1305";
    SqlName: "BASKET_IN";
    TRDR: number;
    MTRL: number;
    QTY: number;
    PRICE_ERP: number;
    PRICE_REQ: number;
    BRANCH: number;
    TRD_BRANCH: number;
    APPUSER_ID: string;
    COMPANY: number;
}

export interface BasketUpdateRoutePayload {
    BASKETID: string | number;
    QTY: number;
    PRICE_ERP?: number;
    PRICE_REQ?: number;
}

// BASKET_UPDATE_QTY :: Payload for updating item quantity or price in the basket.
export interface BasketUpdatePayload {
    service: "SqlData";
    clientID: string;
    appId: "1305";
    SqlName: "BASKET_UPDATE";
    QTY: number;
    BASKETID: number;
    PRICE_ERP?: number;
    PRICE_REQ?: number;
}

// BASKET_REQUESTED_PRICE :: Payload for requesting a new price on an existing basket item.
export interface BasketRequestPricePayload {
    service: "SqlData";
    clientID: string;
    appId: "1305";
    SqlName: "BASKET_REQUESTED_PRICE";
    NEW_PRICE: number;
    BASKETID: number;
}

export interface RequestedPriceListPayload {
    service: "SqlData";
    clientID: string;
    appId: "1305";
    SqlName: "TO_APROVE";
}

export interface IRequestedPriceListRow {
    BASKETID: string;
    TRDR: string;
    MTRL: string;
    CUSTOMER_NAME: string;
    ITEM_CODE: string;
    ITEM_DESCR: string;
    PRICE_ERP: string;
    PRICE_REQ: string;
    CCCBASEPRICE: string;
    KATASTIMA: string;
    APPUSER_ID: string;
    INS_DATE?: string;
}

export interface RequestedPriceListResponse
    extends ApiResponse<IRequestedPriceListRow> { }

export type RequestedPriceUpdateAction = "APPROVE" | "APPROVE_WITH_PRICE";

export interface RequestedPriceUpdateRoutePayload {
    action: RequestedPriceUpdateAction;
    basketId: number;
    paschaPrice?: number;
}

export interface RequestedPriceApprovePayload {
    service: "SqlData";
    clientID: string;
    appId: "1305";
    SqlName: "APPROVAL";
    BASKETID: number;
}

export interface RequestedPriceApproveWithPricePayload {
    service: "SqlData";
    clientID: string;
    appId: "1305";
    SqlName: "APPROVED_W_PRICE";
    PASCHA_PRICE: number;
    BASKETID: number;
}

export interface BasketMassDeleteRoutePayload {
    basketIds: Array<string | number>;
    tableAction?: string;
    method?: string;
    s1Key?: string | number;
    appUserId?: string;
}

export interface BasketMassDeletePayload {
    service: "SqlData";
    clientID: string;
    appId: "1305";
    SqlName: "MASS_DELETE";
    BASKET_IDS: string;
    TABLE_ACTION: string;
    METHOD: string;
    S1_KEY: string;
    APPUSER_ID: string;
}

export interface BasketSubmitRoutePayload {
    TRDR: string;
    CUSTOMER_NAME?: string;
    /** Active branch that submits and will pick the order. */
    BRANCH?: string | number;
    RECEIPT_TYPE?: "receipt" | "invoice";
    NOTES?: string;
    APPUSER_ID?: string;
    USERNAME?: string;
    DELIVDATE?: string;
    items: Array<Partial<IBasketItem>>;
}

export interface BasketOutPayload {
    service: "SqlData";
    clientID: string;
    appId: "1305";
    SqlName: "BASKET_OUT";
    TRDR: string;
}

export interface BasketActionResponse {
    success: boolean;
    message?: string;
    id?: string;
    orderIds?: string[];
    basketIds?: string[];
}

export interface ApiResponse<T> {
    success: boolean;
    message?: string;
    totalcount: number;
    rows: T[];
}

export interface StockFeedbackRoutePayload {
    branch: string;
    days: number;
}

export interface StockFeedbackPayload {
    service: "SqlData";
    clientID: string;
    appId: "1305";
    SqlName: "SALES_PASCHA";
    BRANCH: string;
    DAYS: string;
}

export interface ISalesPaschaRow {
    MTRL: string;
    CODE: string;
    NAME: string;
    CODE1: string;
    CODE2: string;
    CCCSUFIX: string;
    ZGROUP_CODE: string;
    ZB2B_CODE: string;
    SUGGESTED_TRDR: string;
    SUGGESTED_TRDR_CODE: string;
    SUGGESTED_TRDR_NAME: string;
    DAYS: string;
    BRANCH: string;
    MINES: string;
    QTY_WIN: string;
    RYTHMOS_MINA: string;
    Y0: string;
    Y1: string;
    Y2: string;
    Y3: string;
    Y4: string;
    M0: string;
    M1: string;
    M2: string;
    M3: string;
    M4: string;
    R1: string;
    PCT_VS_M1: string;
    TASI_WIN: string;
    ONGOING: string;
    YP1000: string;
    YP1006: string;
    YP1007: string;
    TOTAL_AVAIL: string;
    RES1000: string;
    RES1006: string;
    RES1007: string;
    RES_TOTAL: string;
    END1000: string;
    END1006: string;
    END1007: string;
    END_TOTAL: string;
    FREE_AVAIL: string;
    YP_BRANCH: string;
    RES_BRANCH: string;
    END_BRANCH: string;
    SIM_ITEMS: string;
    SIM_AVAIL: string;
    GRP_ITEMS: string;
    GRP_AVAIL: string;
    B2B_ITEMS: string;
    B2B_AVAIL: string;
}

export type IStockFeedbackRow = ISalesPaschaRow;

export interface StockFeedbackResponse
    extends ApiResponse<IStockFeedbackRow> { }

export interface CompanyStockRoutePayload {
    days: number;
}

export interface CompanyStockPayload {
    service: "SqlData";
    clientID: string;
    appId: "1305";
    SqlName: "SALES_PASCHA";
    BRANCH: "ALL";
    DAYS: string;
}

export type ICompanyStockRow = ISalesPaschaRow;

export interface CompanyStockResponse
    extends ApiResponse<ICompanyStockRow> { }

export interface ItemForensicsRoutePayload {
    mtrl: string | number;
    days: number;
    branch: string;
}

export interface ItemForensicsPayload {
    service: "SqlData";
    clientID: string;
    appId: "1305";
    SqlName: "SALES_PASCHA_ITEM";
    MTRL: string;
    DAYS: string;
    BRANCH: string;
}

export interface IItemForensicsRow {
    MTRL: string;
    CODE: string;
    NAME: string;
    CODE1: string;
    ZGROUP_CODE: string;
    ZB2B_CODE: string;
    DAYS: string;
    BRANCH: string;
    MINES: string;
    SORT: string;
    SCOPE: "ΕΙΔΟΣ" | "ΟΜΟΙΑ" | "GROUP" | "B2B" | string;
    ITEMS: string;
    QTY_WIN: string;
    RYTHMOS_MINA: string;
    Y0: string;
    Y1: string;
    Y2: string;
    Y3: string;
    Y4: string;
    M0: string;
    M1: string;
    M2: string;
    M3: string;
    M4: string;
    TASI_WIN: string;
    YP1000: string;
    YP1006: string;
    YP1007: string;
    AVAIL: string;
    ONGOING: string;
    RES1000: string;
    RES1006: string;
    RES1007: string;
    RES_TOTAL: string;
    END1000: string;
    END1006: string;
    END1007: string;
    END_TOTAL: string;
    FREE_AVAIL: string;
    YP_BRANCH: string;
    RES_BRANCH: string;
    END_BRANCH: string;
    MERIDIO_FETOS: string;
    MERIDIO_PERSI: string;
    MERIDIO_STOK: string;
}

export interface ItemForensicsResponse
    extends ApiResponse<IItemForensicsRow> { }

export type StockRequestStatus = "approved" | "pending" | "deleted";
export type StockRequestOrigin = "STORE" | "PASCHALIDIS";

export type StockRequestUpdateAction = "APPROVE" | "DELETE" | "UPDATE";

export interface StockRequestRoutePayload {
    mtrl: number;
    qty: number;
    branch: string;
    origin: StockRequestOrigin;
    /** Optional supplier override used for this basket insertion only. */
    trdr?: string | number;
}

export interface StockRequestInsertPayload {
    service: "SqlData";
    clientID: string;
    appId: "1305";
    SqlName: "ANTROF_INSERT";
    MTRL: string;
    BRANCH: string;
    QTY_REQUESTED: number;
    APPORIGIN: StockRequestOrigin;
    APPUSER_ID: string;
    TRDR?: string;
}

interface IStockRequestInsertRow {
    MESSAGE_TO_CALLER: string;
    NEW_ID: string;
}

export interface StockRequestInsertResponse
    extends ApiResponse<IStockRequestInsertRow> { }

export interface StockRequestListRoutePayload {
    branch: string;
    origin: StockRequestListOrigin;
}

export type StockRequestListOrigin = "STORE" | "PASCHALIDIS";

export interface StockRequestListPayload {
    service: "SqlData";
    clientID: string;
    appId: "1305";
    SqlName: "ANTROF_LIST";
    BRANCH: string;
    APPORIGIN: StockRequestListOrigin;
}

export interface IStockRequestListRow {
    BASKETID: string;
    MTRL: string;
    ITEM_CODE: string;
    ITEM_NAME: string;
    QTY: string;
    QTY_REQUESTED: string;
    BRANCH: string;
    INS_DATE: string;
    STATUS: string;
    TOTAL_AVAIL: string;
    YP1000: string;
    YP1006: string;
    YP1007: string;
    ONGOING: string;
    ORDERED: string;
    QTY_IN_BASKETS: string;
    TRDR: string;
    TRDR_CODE: string;
    TRDR_NAME: string;
    APPROVED_TS?: string;
}

export interface StockRequestListResponse
    extends ApiResponse<IStockRequestListRow> { }

export interface StockRequestUpdateRoutePayload {
    action: StockRequestUpdateAction;
    basketId: number;
    qty: string;
    trdr?: string;
}

export interface StockRequestUpdatePayload {
    service: "SqlData";
    clientID: string;
    appId: "1305";
    SqlName: "ANATROF_UPDATE";
    ACTION: StockRequestUpdateAction;
    BASKETID: string | number;
    QTY: string;
    TRDR?: string;
    APPUSER_ID: string;
}

interface IStockRequestMessageRow {
    MESSAGE_TO_CALLER: string;
}

export interface StockRequestUpdateResponse
    extends ApiResponse<IStockRequestMessageRow> { }

export interface StockRequestSubmitRoutePayload {
    appUserId?: string;
    deliveryDate?: string;
    notes?: string;
    /** Branch whose stock request is being fulfilled -> SALDOC.TRDBRANCH. */
    requestingBranch: string | number;
    items: IStockRequestListRow[];
}

export interface StockRequestSubmitResponse {
    success: boolean;
    message?: string;
    id?: string;
    orderIds?: string[];
    basketIds?: string[];
}

export interface SupplierBasketSubmitRoutePayload {
    branch: string | number;
    supplierTrdr: string | number;
    transactionDate?: string;
    sodType?: string | number;
    trucks?: string | number;
    items: IStockRequestListRow[];
}

export interface StockRequestProps {
    mtrl: string;
    stock: number;
    quantity: number;
    onQuantityChange: (nextQuantity: number) => void;
    onSubmitRequest: () => void;
    requestStatus: StockRequestStatus | null;
    isSubmittingRequest: boolean;
    requestError: string;
}

export interface EndoBasketAddRoutePayload {
    MTRL: number;
    QTY: number;
    BRANCH: number; // source branch (where stock is requested from)
    TO_BRANCH: number; // destination/requester branch (logged-in branch)
    APPUSER_ID?: string;
    ITEM_CODE?: string;
    ITEM_DESCR?: string;
    MNF_DESCR?: string;
}

export interface EndoBasketAddPayload {
    service: "SqlData";
    clientID: string;
    appId: "1305";
    SqlName: "NOW_ENDO_INSERT";
    MTRL: number;
    QTY: number;
    BRANCH: number; // source branch (where stock is requested from)
    TO_BRANCH: number; // destination/requester branch (logged-in branch)
    APPUSER_ID: string;
}

export interface EndoBasketActionResponse {
    success: boolean;
    message?: string;
    basketId?: string;
    id?: string;
    orderIds?: string[];
    basketIds?: string[];
}

export interface EndoBasketSubmitLineRoutePayload {
    basketIds: string[];
    mtrl: number;
    qty: number;
    /** Branch that holds and sends the items (ENDO row BRANCH) -> BRANCHSEC/WHOUSESEC. */
    supplyingBranch: number;
    /** Branch that asked for them (ENDO row TO_BRANCH) -> TRDBRANCH. */
    requestingBranch: number;
    itemCode?: string;
    itemDescr?: string;
}

export interface EndoBasketSubmitRoutePayload {
    items: EndoBasketSubmitLineRoutePayload[];
    appUserId?: string;
    deliveryDate?: string;
    notes?: string;
}

export interface EndoSubmitGroupResult {
    supplyingBranch: number;
    requestingBranch: number;
    basketIds: string[];
    status: "completed" | "rejected" | "cleanup_pending" | "unconfirmed";
    documentId?: string;
    message?: string;
}

export interface EndoSubmitResponse extends EndoBasketActionResponse {
    groups: EndoSubmitGroupResult[];
}

export interface EndoPrioritySubmitLineRoutePayload {
    mtrl: number;
    qty: number;
    /** Customer-specific ERP unit price used for the customer basket row. */
    priceErp?: number;
    /** Branch where the selected stock is physically available. */
    supplyingBranch: number;
    /** Logged-in branch that creates and owns the Priority document. */
    requestingBranch: number;
}

export interface EndoPrioritySubmitRoutePayload {
    items: EndoPrioritySubmitLineRoutePayload[];
    customerTrdr?: string | number;
    customerName?: string;
    customerTrdBranch?: string | number;
    appUserId?: string;
    deliveryDate?: string;
    notes?: string;
}

export interface IEndoListRow {
    [key: string]: string;
}

export interface EndoListRoutePayload {
    branch: string;
    scope?: "requested" | "received" | "both";
}

export interface EndoListEsoPayload {
    service: "SqlData";
    clientID: string;
    appId: "1305";
    SqlName: "ENDO_LIST_ESO";
    TO_BRANCH: string; // filter: logged-in / requesting branch (same as BRANCH in route)
    BRANCH: string; // filter: logged-in branch (ENDO row BRANCH = supplying branch)
}

export interface EndoListExoPayload {
    service: "SqlData";
    clientID: string;
    appId: "1305";
    SqlName: "ENDO_LIST_EXO";
    BRANCH: string;
}

export interface EndoListUpdateQtyRoutePayload {
    basketId: string | number;
    qty: string | number;
    mtrl: string | number;
    toBranch: string | number;
    branch: string;
    appUserId?: string;
}

export interface EndoListUpdateQtyPayload {
    service: "SqlData";
    clientID: string;
    appId: "1305";
    SqlName: "NOW_ENDO_UPD_QTY";
    BASKETID: string;
    QTY: string;
    MTRL: string;
    TO_BRANCH: string;
    ACTION: "UPDATE";
    APPUSER_ID: string;
}

export interface EndoListSection {
    totalcount: number;
    rows: IEndoListRow[];
}

export interface EndoListsResponse {
    success: boolean;
    message?: string;
    requested: EndoListSection;
    received: EndoListSection;
}

export interface CustomerByTrdrRoutePayload {
    trdr: string;
    name?: string;
}

export interface CustomerByTrdrResponse {
    success: boolean;
    message?: string;
    customer: ICustomerInfo | null;
}
