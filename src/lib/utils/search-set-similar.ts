import type { IItem, SimilarItemGroup } from "@/lib/interface";

export function value(value: unknown): string {
    return String(value ?? "").trim();
}

export function similarGroupValue(valueToNormalize: unknown): string {
    const normalized = value(valueToNormalize);
    return normalized === "0" ? "" : normalized;
}

export function similarItemGroup(item: Pick<IItem, "CODE1_0" | "ITEM_OMOIO">): SimilarItemGroup {
    return {
        code1: similarGroupValue(item.CODE1_0),
        apvCode: similarGroupValue(item.ITEM_OMOIO),
    };
}

export function sameSimilarGroup(left: SimilarItemGroup, right: SimilarItemGroup) {
    return left.code1 === right.code1 && left.apvCode === right.apvCode;
}

export function hasSimilarGroupConflict(
    current: SimilarItemGroup,
    destination: SimilarItemGroup
) {
    return Boolean(
        (current.code1 && current.code1 !== destination.code1) ||
        (current.apvCode && current.apvCode !== destination.apvCode)
    );
}
