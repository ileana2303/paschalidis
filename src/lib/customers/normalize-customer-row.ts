import type { ICustomerInfo } from "@/lib/interface";
import { hasAssignedCustomerGroup } from "@/lib/utils/customer-price-tier";

function readRowField(
    row: Record<string, unknown>,
    ...keys: string[]
): string {
    for (const key of keys) {
        const exact = row[key];
        if (exact != null && String(exact).trim() !== "") {
            return String(exact).trim();
        }

        const match = Object.keys(row).find(
            (candidate) => candidate.toUpperCase() === key.toUpperCase()
        );
        if (match) {
            const value = row[match];
            if (value != null && String(value).trim() !== "") {
                return String(value).trim();
            }
        }
    }

    return "";
}

export function normalizeCustomerRow(
    row: Record<string, unknown> | ICustomerInfo
): ICustomerInfo {
    const source = row as Record<string, unknown>;

    return {
        ...(row as ICustomerInfo),
        TRDR: readRowField(source, "TRDR"),
        CODE: readRowField(source, "CODE"),
        NAME: readRowField(source, "NAME"),
        EMAIL: readRowField(source, "EMAIL"),
        AFM: readRowField(source, "AFM"),
        MAIN_ADDRESS: readRowField(source, "MAIN_ADDRESS"),
        MAIN_CITY: readRowField(source, "MAIN_CITY"),
        PRICE_TIER: readRowField(source, "PRICE_TIER"),
        TRDPGROUP: readRowField(source, "TRDPGROUP") || undefined,
        GROUP_CODE: readRowField(source, "GROUP_CODE") || undefined,
        GROUP_NAME: readRowField(source, "GROUP_NAME") || undefined,
        NUMBER_OF_BRANCHES: readRowField(source, "NUMBER_OF_BRANCHES"),
        YPOLOIPO: readRowField(source, "YPOLOIPO"),
        INDEX_SEARCH: readRowField(source, "INDEX_SEARCH"),
    };
}

export function matchesCustomerTrdr(
    value: unknown,
    trdr: string
): boolean {
    const candidate = String(value ?? "").trim();

    if (!candidate || !trdr) {
        return false;
    }

    if (candidate === trdr) {
        return true;
    }

    const candidateNumber = Number(candidate);
    const trdrNumber = Number(trdr);

    return (
        Number.isFinite(candidateNumber) &&
        Number.isFinite(trdrNumber) &&
        candidateNumber === trdrNumber
    );
}

export function shouldPreferCustomerRow(
    current: ICustomerInfo,
    candidate: ICustomerInfo
): boolean {
    const currentHasGroup = hasAssignedCustomerGroup(current);
    const candidateHasGroup = hasAssignedCustomerGroup(candidate);

    if (!currentHasGroup && candidateHasGroup) {
        return false;
    }

    if (currentHasGroup && !candidateHasGroup) {
        return true;
    }

    return false;
}

export function dedupeCustomersByTrdr(
    rows: Array<Record<string, unknown> | ICustomerInfo>
): ICustomerInfo[] {
    const customersByTrdr = new Map<string, ICustomerInfo>();

    for (const row of rows) {
        const normalized = normalizeCustomerRow(row);
        const trdr = String(normalized.TRDR ?? "").trim();

        if (!trdr) {
            continue;
        }

        const existing = customersByTrdr.get(trdr);

        if (!existing || shouldPreferCustomerRow(existing, normalized)) {
            customersByTrdr.set(trdr, normalized);
        }
    }

    return Array.from(customersByTrdr.values());
}

export function selectCustomerRowForTrdr(
    rows: Array<Record<string, unknown> | ICustomerInfo>,
    trdr: string
): ICustomerInfo | null {
    const matches = rows
        .map((row) => normalizeCustomerRow(row))
        .filter((customer) => matchesCustomerTrdr(customer.TRDR, trdr));

    if (matches.length === 0) {
        return null;
    }

    if (matches.length === 1) {
        return matches[0];
    }

    const unassigned = matches.find((customer) => !hasAssignedCustomerGroup(customer));

    return unassigned ?? matches[0];
}
