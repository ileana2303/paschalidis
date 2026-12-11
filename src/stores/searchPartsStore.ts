import { create } from "zustand";
import { IItem } from "@/lib/interface";

type SearchPartsStore = {
    trdr: string | null;
    searchTerm: string;
    activeSearch: string;
    items: IItem[];
    hasSearched: boolean;
    setTrdr: (trdr: string | null) => void;
    setSearchTerm: (searchTerm: string) => void;
    setActiveSearch: (activeSearch: string) => void;
    setItems: (items: IItem[]) => void;
    setHasSearched: (hasSearched: boolean) => void;
    clearState: () => void;
    applyRefreshSnapshot: (snapshot: {
        trdr: string | null;
        searchTerm: string;
        activeSearch: string;
        items: IItem[];
        hasSearched: boolean;
    }) => void;
};

export const useSearchPartsStore = create<SearchPartsStore>()(
    (set) => ({
        trdr: null,
        searchTerm: "",
        activeSearch: "",
        items: [],
        hasSearched: false,
        setTrdr: (trdr) => set({ trdr }),
        setSearchTerm: (searchTerm) => set({ searchTerm }),
        setActiveSearch: (activeSearch) => set({ activeSearch }),
        setItems: (items) => set({ items }),
        setHasSearched: (hasSearched) => set({ hasSearched }),
        clearState: () =>
            set({
                trdr: null,
                searchTerm: "",
                activeSearch: "",
                items: [],
                hasSearched: false,
            }),
        applyRefreshSnapshot: (snapshot) =>
            set({
                trdr: snapshot.trdr,
                searchTerm: snapshot.searchTerm,
                activeSearch: snapshot.activeSearch,
                items: snapshot.items,
                hasSearched: snapshot.hasSearched,
            }),
    }),
);