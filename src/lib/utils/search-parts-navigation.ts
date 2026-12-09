export function getSearchPartsHref(trdr?: string | null, part?: string) {
    const params = new URLSearchParams();
    if (trdr?.trim()) params.set("trdr", trdr.trim());
    if (part?.trim()) params.set("part", part.trim());
    const query = params.toString();
    return query ? `/search-parts?${query}` : "/search-parts";
}

export function getSearchCustomerHref(part?: string) {
    const trimmedPart = part?.trim();
    return trimmedPart
        ? `/search-customer?${new URLSearchParams({ part: trimmedPart })}`
        : "/search-customer";
}
