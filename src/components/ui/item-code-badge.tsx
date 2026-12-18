import CopyCodeButton from "@/components/ui/copy-code-button";

interface ItemCodeBadgeProps {
  code: string | number | null | undefined;
  className?: string;
  showTooltip?: boolean;
  wrap?: boolean;
}

export default function ItemCodeBadge({
  code,
  className = "",
  showTooltip = true,
  wrap = false,
}: ItemCodeBadgeProps) {
  return (
    <CopyCodeButton
      code={code}
      variant="badge"
      showConfirmation
      showTooltip={showTooltip}
      wrap={wrap}
      className={className}
    />
  );
}
