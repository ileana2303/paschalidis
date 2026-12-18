"use client";

import { useLayoutEffect, useState } from "react";
import { DOCKED_SUMMARY_LAYOUT_MEDIA_QUERY } from "@/components/search/search-layout";

/** True when viewport is wider than typical 1080p (1920px) — docked summary & wide part rows. */
export function useDockedSummaryLayout() {
    const [isDocked, setIsDocked] = useState(() => {
        if (typeof window === "undefined") {
            return true;
        }

        return window.matchMedia(DOCKED_SUMMARY_LAYOUT_MEDIA_QUERY).matches;
    });

    useLayoutEffect(() => {
        const query = window.matchMedia(DOCKED_SUMMARY_LAYOUT_MEDIA_QUERY);
        const sync = () => setIsDocked(query.matches);
        sync();
        query.addEventListener("change", sync);
        return () => query.removeEventListener("change", sync);
    }, []);

    return isDocked;
}