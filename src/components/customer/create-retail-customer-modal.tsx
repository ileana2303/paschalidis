"use client";

import { useState } from "react";
import toast from "react-hot-toast";
import { Modal } from "@/components/ui/modal";
import Label from "@/components/template-components/form/Label";
import { Check, Loader2 } from "@/lib/icons/lucide";
import { useCreateRetailCustomerMutation } from "@/hooks/queries/useApiMutations";
import { normalizeBranchCode } from "@/lib/auth/branches";
import { useAuthStore } from "@/stores/authStore";
import type { ICustomerInfo } from "@/lib/interface";

type CreateRetailCustomerModalProps = {
    onClose: () => void;
    onCreated: (customer: ICustomerInfo) => void;
};

const INPUT_CLASS_NAME =
    "h-11 w-full rounded-lg border border-gray-300 bg-transparent px-3 py-2.5 text-sm text-gray-800 outline-none transition focus:border-brand-400 focus:ring-2 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90";

const ADDRESS_FIELDS = [
    { key: "address", label: "Διεύθυνση", autoComplete: "street-address" },
    { key: "zip", label: "Ταχυδρομικός κώδικας", autoComplete: "postal-code" },
    { key: "city", label: "Πόλη", autoComplete: "address-level2" },
] as const;

export default function CreateRetailCustomerModal({
    onClose,
    onCreated,
}: CreateRetailCustomerModalProps) {
    const [name, setName] = useState("");
    const [phone, setPhone] = useState("");
    const [addressFields, setAddressFields] = useState({ address: "", zip: "", city: "" });
    const { mutateAsync: createRetailCustomer, isPending } =
        useCreateRetailCustomerMutation();

    const handleSubmit = async () => {
        if (isPending) return;

        const branch = normalizeBranchCode(useAuthStore.getState().user?.mainBranch);
        const normalizedName = name.normalize("NFC").trim();
        const normalizedPhone = phone.normalize("NFC").trim();
        const address = addressFields.address.normalize("NFC").trim() || ".";
        const zip = addressFields.zip.normalize("NFC").trim() || ".";
        const city = addressFields.city.normalize("NFC").trim() || ".";

        if (!normalizedName || !normalizedPhone) {
            toast.error("Συμπληρώστε όνομα και τηλέφωνο.");
            return;
        }

        if (!branch) {
            toast.error("Επιλέξτε ενεργό κατάστημα.");
            return;
        }

        try {
            const response = await createRetailCustomer({
                branch,
                name: normalizedName,
                phone: normalizedPhone,
                address,
                zip,
                city,
            });
            const trdr = String(response.id ?? "").trim();

            const customer: ICustomerInfo = {
                TRDR: trdr,
                CODE: normalizedPhone,
                NAME: normalizedName,
                EMAIL: "",
                AFM: "000000000",
                MAIN_ADDRESS: address,
                MAIN_CITY: city,
                PRICE_TIER: "RETAIL",
                NUMBER_OF_BRANCHES: "1",
                YPOLOIPO: "0",
                INDEX_SEARCH: [normalizedName, normalizedPhone].join(" "),
                IS_RETAIL_CUSTOMER: true,
            };

            toast.success("Ο πελάτης λιανικής δημιουργήθηκε.");
            onCreated(customer);
        } catch (error) {
            toast.error(
                error instanceof Error
                    ? error.message
                    : "Αποτυχία δημιουργίας πελάτη λιανικής."
            );
        }
    };

    return (
        <Modal
            isOpen
            onClose={() => { if (!isPending) onClose(); }}
            showCloseButton={!isPending}
            className="m-4 max-w-xl"
        >
            <form
                className="p-6 sm:p-8"
                onSubmit={(event) => {
                    event.preventDefault();
                    void handleSubmit();
                }}
            >
                <div className="pr-12">
                    <p className="text-xs font-semibold uppercase tracking-wider text-brand-600">
                        Πελάτης λιανικής
                    </p>
                    <h3 className="mt-1 text-xl font-semibold text-gray-900 dark:text-white">
                        Νέος πελάτης
                    </h3>
                    <p className="mt-1 text-sm text-gray-500">
                        Ο πελάτης θα δημιουργηθεί στο ERP και θα επιλεγεί για το νέο καλάθι.
                    </p>
                </div>

                <div className="mt-7 grid gap-4">
                    <div>
                        <Label htmlFor="retail-customer-name">Όνομα *</Label>
                        <input
                            id="retail-customer-name"
                            value={name}
                            onChange={(event) => setName(event.target.value)}
                            autoComplete="name"
                            autoFocus
                            required
                            maxLength={100}
                            className={INPUT_CLASS_NAME}
                        />
                    </div>
                    <div>
                        <Label htmlFor="retail-customer-phone">Τηλέφωνο *</Label>
                        <input
                            id="retail-customer-phone"
                            type="tel"
                            value={phone}
                            onChange={(event) => setPhone(event.target.value)}
                            autoComplete="tel"
                            required
                            maxLength={100}
                            className={INPUT_CLASS_NAME}
                        />
                    </div>
                    {ADDRESS_FIELDS.map(({ key, label, autoComplete }) => (
                        <div key={key}>
                            <Label htmlFor={`retail-customer-${key}`}>{label}</Label>
                            <input
                                id={`retail-customer-${key}`}
                                value={addressFields[key]}
                                onChange={(event) => setAddressFields({
                                    ...addressFields,
                                    [key]: event.target.value,
                                })}
                                autoComplete={autoComplete}
                                maxLength={100}
                                className={INPUT_CLASS_NAME}
                            />
                        </div>
                    ))}
                </div>

                <div className="mt-7 flex flex-col-reverse gap-3 border-t border-gray-100 pt-5 dark:border-gray-800 sm:flex-row sm:justify-end">
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={isPending}
                        className="inline-flex h-11 items-center justify-center rounded-lg border border-gray-300 px-5 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 dark:border-gray-700 dark:text-gray-200 dark:hover:bg-gray-800"
                    >
                        Ακύρωση
                    </button>
                    <button
                        type="submit"
                        disabled={isPending}
                        className="inline-flex h-11 min-w-44 items-center justify-center gap-2 rounded-lg bg-brand-500 px-5 text-sm font-medium text-white hover:bg-brand-600 disabled:cursor-not-allowed disabled:bg-brand-300"
                    >
                        {isPending ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                            <Check className="h-4 w-4" />
                        )}
                        {isPending ? "Δημιουργία..." : "Δημιουργία πελάτη"}
                    </button>
                </div>
            </form>
        </Modal>
    );
}
