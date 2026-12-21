"use client";

import {
    createContext,
    useContext,
    useLayoutEffect,
    useMemo,
    useRef,
    useState,
    type ReactNode,
} from "react";
import {
    CART_SPLIT_DOCKED_SUMMARY_MIN_PX,
    CART_SPLIT_ROW_MIN_PX,
    cartSplitPageShellClassName,
    type CartSplitLayoutSnapshot,
    measureCartSplitLayout,
} from "@/components/search/search-layout";

const defaultSnapshot: CartSplitLayoutSnapshot = measureCartSplitLayout(
    CART_SPLIT_DOCKED_SUMMARY_MIN_PX + 1
);

const CartSplitLayoutContext = createContext<CartSplitLayoutSnapshot>(defaultSnapshot);

export function CartSplitLayoutShell({
    className = "",
    children,
}: {
    className?: string;
    children: ReactNode;
}) {
    const containerRef = useRef<HTMLDivElement>(null);
    const [snapshot, setSnapshot] = useState<CartSplitLayoutSnapshot>(defaultSnapshot);

    useLayoutEffect(() => {
        const element = containerRef.current;
        if (!element) {
            return;
        }

        const update = () => {
            setSnapshot(measureCartSplitLayout(element.clientWidth));
        };

        update();

        const observer = new ResizeObserver(update);
        observer.observe(element);

        return () => observer.disconnect();
    }, []);

    const value = useMemo(() => snapshot, [snapshot]);

    return (
        <CartSplitLayoutContext.Provider value={value}>
            <div
                ref={containerRef}
                className={[className, cartSplitPageShellClassName(snapshot.isRowLayout)]
                    .filter(Boolean)
                    .join(" ")}
            >
                {children}
            </div>
        </CartSplitLayoutContext.Provider>
    );
}

export function useCartSplitLayout() {
    return useContext(CartSplitLayoutContext);
}

export function useDockedCartSummaryLayout() {
    return useCartSplitLayout().isDockedSummary;
}