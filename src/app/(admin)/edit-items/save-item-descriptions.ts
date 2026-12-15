import { isAxiosError } from "axios";
import { updateEditableItem } from "@/lib/api-client/items";

const MAX_CONCURRENT_UPDATES = 3;

type DescriptionUpdate = { key: string; code: string };
export type DescriptionUpdateOutcome =
    | (DescriptionUpdate & { success: true })
    | (DescriptionUpdate & { success: false; message: string });

export async function saveItemDescriptions(
    items: DescriptionUpdate[],
    description: string,
    onSettled: (outcome: DescriptionUpdateOutcome) => void
) {
    const remaining = items.values();

    async function saveNext() {
        for (const item of remaining) {
            let outcome: DescriptionUpdateOutcome;
            try {
                await updateEditableItem({ key: item.key, fields: { NAME: description }, bulkDescriptionEdit: true });
                outcome = { ...item, success: true };
            } catch (error) {
                const message = isAxiosError<{ message?: string }>(error)
                    ? error.response?.data?.message
                    : error instanceof Error ? error.message : undefined;
                outcome = { ...item, success: false, message: message || "Η αποθήκευση δεν επιβεβαιώθηκε." };
            }
            onSettled(outcome);
        }
    }

    await Promise.all(Array.from({ length: Math.min(MAX_CONCURRENT_UPDATES, items.length) }, saveNext));
}
