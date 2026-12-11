import type { ReactNode } from "react";

interface DataTableHeaderProps {
  title: ReactNode;
  description?: string;
  count?: ReactNode;
  action?: ReactNode;
  className?: string;
  countClassName?: string;
  /** Hides the description below `lg` to save vertical space on phones/tablets. */
  collapseDescriptionOnMobile?: boolean;
}

export default function DataTableHeader({
  title,
  description,
  count,
  action,
  className = "",
  countClassName = "",
  collapseDescriptionOnMobile = false,
}: DataTableHeaderProps) {
  const shouldRenderCount = count != null;
  const isComplexCount =
    shouldRenderCount && typeof count !== "number" && typeof count !== "string";

  return (
    <div className={["@container min-w-0 border-b border-gray-100 px-4 py-3 dark:border-gray-800 sm:px-5 lg:py-4", className].join(" ")}>
      <div className="flex min-w-0 flex-col gap-3 lg:flex-row lg:items-start lg:justify-between lg:gap-4 xl:items-center">
        <div className="min-w-0">
          <div
            className={[
              "flex min-w-0 items-center gap-2",
              isComplexCount
                ? "max-lg:flex-col max-lg:items-start max-lg:gap-1.5"
                : "",
            ].join(" ")}
          >
            <h2 className="text-base font-semibold text-gray-900 dark:text-white">
              {title}
            </h2>

            {shouldRenderCount &&
              (typeof count === "number" || typeof count === "string" ? (
                <span
                  className={[
                    "inline-flex min-w-7 justify-center rounded-full bg-gray-100 px-2.5 py-1 text-xs font-semibold text-gray-700 dark:bg-gray-800 dark:text-gray-300",
                    countClassName,
                  ].join(" ")}
                >
                  {count}
                </span>
              ) : (
                <div className="max-lg:max-w-full max-lg:overflow-x-auto max-lg:pb-0.5">
                  {count}
                </div>
              ))}
          </div>

          {description && (
            <p
              className={[
                "mt-1 text-sm text-gray-500 dark:text-gray-400",
                collapseDescriptionOnMobile ? "hidden lg:block" : "",
              ].join(" ")}
            >
              {description}
            </p>
          )}
        </div>

        {action && (
          <div className="min-w-0 w-full lg:min-w-0 lg:w-auto lg:max-w-full">
            {action}
          </div>
        )}
      </div>
    </div>
  );
}
