import { UsersRound } from "@/lib/icons/lucide";
import type { ICustomerInfo } from "@/lib/interface";
import GroupBadge from "@/components/ui/group-badge";

interface CustomerGroupBadgeProps {
    customer: Pick<ICustomerInfo, "TRDPGROUP" | "GROUP_CODE" | "GROUP_NAME">;
    className?: string;
}

function resolveCustomerGroupId(
    trdpGroup: ICustomerInfo["TRDPGROUP"]
): string | undefined {
    const id = String(trdpGroup ?? "").trim();

    if (!id || id === "0") {
        return undefined;
    }

    return id;
}

/** Customer group (TRDPGROUP · GROUP_CODE - GROUP_NAME). */
export default function CustomerGroupBadge({ customer, className = "" }: CustomerGroupBadgeProps) {
    return (
        <GroupBadge
            id={resolveCustomerGroupId(customer.TRDPGROUP)}
            code={customer.GROUP_CODE}
            name={customer.GROUP_NAME}
            icon={UsersRound}
            idLabel="TRDPGROUP"
            emptyLabel="Χωρίς ομάδα"
            tone="brand"
            className={className}
        />
    );
}
