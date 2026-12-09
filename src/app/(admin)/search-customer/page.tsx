import type { Metadata } from "next";
import { Suspense } from "react";
import SearchCustomerClient from "./search-customer-client";

const title = "Αναζήτηση Πελατών";

export const metadata: Metadata = {
    title: `${title} | Oval`,
};

export default function SearchCustomerPage() {
    return (
        <Suspense fallback={null}>
            <SearchCustomerClient />
        </Suspense>
    );
}
