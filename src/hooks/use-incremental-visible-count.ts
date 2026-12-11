"use client";

import {
    useCallback,
    useEffect,
    useRef,
    useState,
    type RefObject,
    type UIEvent,
} from "react";

const INITIAL_VISIBLE_COUNT = 40;
const LOAD_MORE_COUNT = 40;
const SCROLL_LOAD_THRESHOLD_PX = 480;

interface UseIncrementalVisibleCountParams {
    totalCount: number;
    scrollRef: RefObject<HTMLDivElement | null>;
    resetKey: string;
}

export function useIncrementalVisibleCount({
    totalCount,
    scrollRef,
    resetKey,
}: UseIncrementalVisibleCountParams) {
    const [visibleCount, setVisibleCount] = useState(INITIAL_VISIBLE_COUNT);
    const visibleCountRef = useRef(visibleCount);

    visibleCountRef.current = visibleCount;

    useEffect(() => {
        setVisibleCount(INITIAL_VISIBLE_COUNT);
    }, [resetKey]);

    const loadMoreIfNeeded = useCallback(
        (scrollElement?: HTMLDivElement | null) => {
            const element = scrollElement ?? scrollRef.current;

            if (!element) {
                return;
            }

            const currentVisible = visibleCountRef.current;

            if (currentVisible >= totalCount) {
                return;
            }

            const distanceFromBottom =
                element.scrollHeight - element.scrollTop - element.clientHeight;

            if (distanceFromBottom > SCROLL_LOAD_THRESHOLD_PX) {
                return;
            }

            setVisibleCount((prev) =>
                Math.min(totalCount, prev + LOAD_MORE_COUNT)
            );
        },
        [scrollRef, totalCount]
    );

    const handleScroll = useCallback(
        (event: UIEvent<HTMLDivElement>) => {
            loadMoreIfNeeded(event.currentTarget);
        },
        [loadMoreIfNeeded]
    );

    useEffect(() => {
        if (visibleCount >= totalCount) {
            return;
        }

        const element = scrollRef.current;

        if (!element) {
            return;
        }

        if (element.scrollHeight <= element.clientHeight + 1) {
            setVisibleCount((prev) => Math.min(totalCount, prev + LOAD_MORE_COUNT));
        }
    }, [scrollRef, totalCount, visibleCount, resetKey]);

    const hasMoreToRender = visibleCount < totalCount;

    return {
        visibleCount,
        hasMoreToRender,
        handleScroll,
    };
}