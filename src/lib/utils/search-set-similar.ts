import type { IItem, SimilarItemGroup } from "@/lib/interface";

export function value(value: unknown): string {
    return String(value ?? "").trim();
}

export function similarItemGroup(item: Pick<IItem, "CODE1_0" | "ITEM_OMOIO">): SimilarItemGroup {
    return { code1: value(item.CODE1_0), apvCode: value(item.ITEM_OMOIO) };
}

export function sameSimilarGroup(left: SimilarItemGroup, right: SimilarItemGroup) {
    return left.code1 === right.code1 && left.apvCode === right.apvCode;
}
