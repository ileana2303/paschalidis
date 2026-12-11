"use client";

import { useCallback, useLayoutEffect, useRef, useState } from "react";
import type { IItem } from "@/lib/interface";
import { useModal } from "@/hooks/useModal";
import {
    useSearchItemsByTrdrMutation,
    useSearchItemsMutation,
} from "@/hooks/queries/useApiMutations";

interface UseSearchPartsPageControllerParams {
    trdr: string | null;
    search: string;
    activeSearch: string;
    setSearch: (value: string) => void;
    setActiveSearch: (value: string) => void;
    setItems: (items: IItem[]) => void;
    setHasSearched: (value: boolean) => void;
    setSearchStateTrdr: (trdr: string | null) => void;
}

export function useSearchPartsPageController({
    trdr,
    search,
    activeSearch,
    setSearch,
    setActiveSearch,
    setItems,
    setHasSearched,
    setSearchStateTrdr,
}: UseSearchPartsPageControllerParams) {
    const [modalSearch, setModalSearch] = useState("");
    const [loading, setLoading] = useState(false);
    const searchRequestIdRef = useRef(0);

    useLayoutEffect(() => () => {
        searchRequestIdRef.current += 1;
    }, []);

    const {
        isOpen: isSearchModalOpen,
        openModal: openSearchModal,
        closeModal: closeSearchModal,
    } = useModal();
    const { mutateAsync: searchItems } = useSearchItemsMutation();
    const { mutateAsync: searchItemsByTrdr } = useSearchItemsByTrdrMutation();

    const handleOpenSearchModal = useCallback(() => {
        setModalSearch("");
        openSearchModal();
    }, [openSearchModal]);

    const runSearch = useCallback(async (
        value: string,
        selectedTrdr: string | null = trdr
    ) => {
        const trimmedSearch = value.trim();

        if (!trimmedSearch) return false;

        const requestId = ++searchRequestIdRef.current;
        setActiveSearch(trimmedSearch);
        setSearch(trimmedSearch);
        setItems([]);
        setSearchStateTrdr(selectedTrdr);
        setHasSearched(true);
        setLoading(true);

        try {
            const data = selectedTrdr
                ? await searchItemsByTrdr({
                    search: trimmedSearch,
                    trdr: selectedTrdr,
                })
                : await searchItems(trimmedSearch);

            if (searchRequestIdRef.current !== requestId) {
                return false;
            }

            if (data.success) {
                setItems(data.rows);
            } else {
                setItems([]);
            }

            return true;
        } catch (error) {
            if (searchRequestIdRef.current === requestId) {
                setItems([]);
                console.error(error);
            }
            return false;
        } finally {
            if (searchRequestIdRef.current === requestId) {
                setLoading(false);
            }
        }
    }, [
        trdr,
        searchItems,
        searchItemsByTrdr,
        setActiveSearch,
        setHasSearched,
        setItems,
        setSearch,
        setSearchStateTrdr,
    ]);

    const invalidateSearchResults = useCallback(() => {
        searchRequestIdRef.current += 1;
        setItems([]);
        setLoading(false);
    }, [setItems]);

    const handleSearch = useCallback(async () => {
        await runSearch(search);
    }, [runSearch, search]);

    const handleModalSearch = useCallback(async () => {
        const hasRunSearch = await runSearch(modalSearch);

        if (hasRunSearch) {
            closeSearchModal();
        }
    }, [closeSearchModal, modalSearch, runSearch]);

    return {
        modalSearch,
        setModalSearch,
        activeSearch,
        loading,
        isSearchModalOpen,
        closeSearchModal,
        handleOpenSearchModal,
        invalidateSearchResults,
        runSearch,
        handleSearch,
        handleModalSearch,
    };
}
