import type { IItem } from "@/lib/interface";
import { storageKey } from "@/lib/storage-keys";

const REFRESH_SNAPSHOT_KEY = storageKey("search-parts-refresh-snapshot");

export type SearchPartsRefreshSnapshot = {
    trdr: string | null;
    searchTerm: string;
    activeSearch: string;
    items: IItem[];
    hasSearched: boolean;
};

export function readSearchPartsRefreshSnapshot(): SearchPartsRefreshSnapshot | null {
    if (typeof window === "undefined") {
        return null;
    }

    try {
        const raw = sessionStorage.getItem(REFRESH_SNAPSHOT_KEY);

        if (!raw) {
            return null;
        }

        const parsed = JSON.parse(raw) as SearchPartsRefreshSnapshot;

        if (!parsed || typeof parsed !== "object") {
            return null;
        }

        return {
            trdr: parsed.trdr ?? null,
            searchTerm: String(parsed.searchTerm ?? ""),
            activeSearch: String(parsed.activeSearch ?? ""),
            items: Array.isArray(parsed.items) ? parsed.items : [],
            hasSearched: Boolean(parsed.hasSearched),
        };
    } catch {
        return null;
    }
}

export function writeSearchPartsRefreshSnapshot(snapshot: SearchPartsRefreshSnapshot): void {
    if (typeof window === "undefined") {
        return;
    }

    try {
        sessionStorage.setItem(REFRESH_SNAPSHOT_KEY, JSON.stringify(snapshot));
    } catch {
        // Ignore quota / serialization errors.
    }
}

export function clearSearchPartsRefreshSnapshot(): void {
    if (typeof window === "undefined") {
        return;
    }

    try {
        sessionStorage.removeItem(REFRESH_SNAPSHOT_KEY);
    } catch {
    }
}