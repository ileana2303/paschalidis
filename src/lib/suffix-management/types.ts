export type SoftOneFlag = 0 | 1;
export type SuffixSaveKind = "SUFIX" | "B2B";

export interface SuffixRow {
  SOSUFIX: string;
  NAME: string;
  PERCNT00: number | string | null;
  PERCNT01: number | string | null;
  PERCNT02: number | string | null;
  PERCNT03: number | string | null;
  PERCNT04: number | string | null;
  PERCNT05: number | string | null;
  PERCNT99: number | string | null;
  ISACTIVE: SoftOneFlag;
  ZGROUP_ID: number;
  ZGROUP_CODE: string;
  ZB2B_ID: number;
  ZB2B_CODE: string;
  SUPPLIER_CODE: string;
  SUPPLIER_NAME: string;
  REMARKS: string;
  NOTES: string;
  SUGGESTED_TRDR: number | string | null;
  SUGGESTED_TRDR_CODE: string;
  SUGGESTED_TRDR_NAME: string;
  EXTRA_ACTIVE: SoftOneFlag;
  NEEDS_EXTRA: SoftOneFlag;
}

export interface SuffixGroup {
  ZGROUP_ID: number;
  ZGROUP_CODE: string;
  ZGROUP_NAME: string;
  DESCR: string;
  SORT_ORDER: number;
  IS_ACTIVE: SoftOneFlag;
}

export interface SuffixB2B {
  ZB2B_ID: number;
  ZB2B_CODE: string;
  ZB2B_NAME: string;
  DESCR: string;
  SORT_ORDER: number;
  IS_ACTIVE: SoftOneFlag;
}

export interface SuffixListCounts {
  sufix: number;
  groups: number;
  b2b: number;
}

export interface SuffixListFilters {
  /** A suffix key or an exact list of keys. Values remain strings to preserve leading zeroes. */
  sosufix?: string | string[];
  zgroupId?: number;
  zb2bId?: number;
  search?: string;
  needsExtra?: 1;
}

export interface SuffixListRequest extends SuffixListFilters {
  clientID: string;
}

export interface SuffixListSuccessResponse {
  success: true;
  counts: SuffixListCounts;
  sufix: SuffixRow[];
  groups: SuffixGroup[];
  b2b: SuffixB2B[];
}

export interface SuffixListErrorResponse {
  success: false;
  error: string;
}

export type SuffixListResponse =
  | SuffixListSuccessResponse
  | SuffixListErrorResponse;

export interface SuffixSaveFields {
  NAME: string;
  ZGROUP_ID: number;
  ZGROUP_CODE: string;
  ZB2B_ID: number;
  ZB2B_CODE: string;
  SUPPLIER_CODE: string;
  SUPPLIER_NAME: string;
  SUGGESTED_TRDR: number | string | "";
  SUGGESTED_TRDR_CODE: string;
  SUGGESTED_TRDR_NAME: string;
  PERCNT00: number | "";
  PERCNT01: number | "";
  PERCNT02: number | "";
  PERCNT03: number | "";
  PERCNT04: number | "";
  PERCNT05: number | "";
  PERCNT99: number | "";
  REMARKS: string;
  NOTES: string;
  IS_ACTIVE: SoftOneFlag;
}

export type SuffixSaveRow = {
  SOSUFIX: string;
} & Partial<SuffixSaveFields>;

export interface B2BSaveFields {
  ZB2B_NAME: string;
  DESCR: string;
  SORT_ORDER: number;
  IS_ACTIVE: SoftOneFlag;
}

export type B2BSaveRow = {
  ZB2B_CODE: string;
} & Partial<B2BSaveFields>;

export type SuffixSaveRoutePayload =
  | { kind?: "SUFIX"; rows: SuffixSaveRow[] }
  | { kind: "B2B"; rows: B2BSaveRow[] };

export interface SuffixSaveRequest {
  clientID: string;
  kind: SuffixSaveKind;
  rows: Array<SuffixSaveRow | B2BSaveRow>;
}

export interface SuffixSaveErrorItem {
  row: number;
  key: string | null;
  error: string;
}

export interface SuffixSaveSuccessResponse {
  success: true;
  kind: SuffixSaveKind;
  saved: number;
  failed: number;
  errors: SuffixSaveErrorItem[];
}

export interface SuffixSaveFailureResponse {
  success: false;
  kind?: SuffixSaveKind;
  saved?: number;
  failed?: number;
  errors?: SuffixSaveErrorItem[];
  error?: string;
}

export type SuffixSaveResponse =
  | SuffixSaveSuccessResponse
  | SuffixSaveFailureResponse;

/** SqlData SYNC_MTRGROUP_FROM_SUFIX: re-syncs item MTRGROUP from suffix data. */
export interface SyncMtrGroupFromSuffixRequest {
  service: "SqlData";
  clientID: string;
  appId: "1305";
  SqlName: "SYNC_MTRGROUP_FROM_SUFIX";
  /** Empty string syncs every suffix. */
  SUFIX: string;
}

export interface SyncMtrGroupFromSuffixRow {
  EIDI_POU_ALLAKSAN: string;
  EPITHEMA: string;
  ORA: string;
}

export interface SyncMtrGroupFromSuffixSuccessResponse {
  success: true;
  totalcount: number;
  rows: SyncMtrGroupFromSuffixRow[];
}

export interface SyncMtrGroupFromSuffixErrorResponse {
  success: false;
  error?: string;
}

export type SyncMtrGroupFromSuffixResponse =
  | SyncMtrGroupFromSuffixSuccessResponse
  | SyncMtrGroupFromSuffixErrorResponse;

/**
 * SqlData SUFIX_ITEMS. ZGROUP wins over SUFIX/MODE when given.
 * All values arrive as text and NULL fields are omitted.
 */
export type SuffixItemsMode = "COUNT" | "LIST";

export interface SuffixItemsRequest {
  service: "SqlData";
  clientID: string;
  appId: "1305";
  SqlName: "SUFIX_ITEMS";
  SUFIX: string;
  ZGROUP: string;
  MODE: SuffixItemsMode;
}

/** Route body: give `sufix` or `zgroup`. */
export type SuffixItemsParams =
  | { sufix: string; mode: SuffixItemsMode; zgroup?: never }
  | { zgroup: string; sufix?: never; mode?: never };

/** COUNT row for one suffix, and each row of a ZGROUP lookup. */
export interface SuffixItemsSummaryRow {
  SUFIX?: string;
  SUFIX_NAME?: string;
  ZGROUP_CODE?: string;
  MTRGROUP?: string;
  ZB2B_CODE?: string;
  EIDI?: string;
  ME_YPOLOIPO?: string;
  XORIS_XONDRIKI?: string;
  TEMACHIA?: string;
}

/**
 * LIST row: one item. Store balances arrive as YP<store> columns (YP1000,
 * YP1006, ...), so the row also stays open to keys not listed here.
 */
export interface SuffixItemsListRow {
  [column: string]: string | undefined;
  MTRL?: string;
  ITEM_CODE?: string;
  ITEM_DESCR?: string;
  ITEM_OMOIO?: string;
  GROUP_CODE?: string;
  MTRGROUP?: string;
  TOTAL_AVAIL?: string;
  NET_QTY_AVAILABLE?: string;
  PRICE_WHOLE?: string;
  PRICE_RETAIL?: string;
  STANDCOST?: string;
  PRICEW01?: string;
  PRICEW05?: string;
  STATUS_LABEL?: string;
}

export interface SuffixItemsSuccessResponse<Row> {
  success: true;
  totalcount: number;
  rows: Row[];
}

export interface SuffixItemsErrorResponse {
  success: false;
  error?: string;
}

export type SuffixItemsResponse<Row> =
  | SuffixItemsSuccessResponse<Row>
  | SuffixItemsErrorResponse;
