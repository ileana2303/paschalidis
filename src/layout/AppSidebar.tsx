"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import {
  BadgePercent,
  ChevronDown,
  ClipboardList,
  MoreHorizontal,
  PackageSearch,
  Pencil,
  Layers2,
  LayoutDashboard,
  ListChevronsDownUp,
  ListChevronsUpDown,
  Settings,
  SlidersHorizontal,
  Table2,
  GitCompareArrows,
  Handshake,
  type LucideIcon,
  Send,
  Truck,
  Upload,
  UserSearch,
  UsersRound,
} from "@/lib/icons/lucide";
import { useSidebar } from "../context/SidebarContext";
import { History, ListTodo, Receipt, ShoppingBasket, Warehouse } from "lucide-react";
import { useAuthStore } from "@/stores/authStore";
import { canAccessPath, PICKING_LIST_STATUS_PATH } from "@/lib/auth/permissions";
import { ENDO_RECEIVED_PATH, PICKING_LIST_PATH, PRICE_REQUESTS_PATH, STOCK_REQUESTS_PATH } from "@/lib/notifications";
import type { AuthPermissions } from "@/lib/auth/types";

type NavSubItem = {
  name: string;
  path: string;
  icon: LucideIcon;
};

type NavItem = {
  name: string;
  icon: LucideIcon;
  path?: string;
  subItems?: NavSubItem[];
};

const navItems: NavItem[] = [
  {
    icon: UserSearch,
    name: "Αναζήτηση Πελατών",
    path: "/search-customer",
  },
  {
    icon: PackageSearch,
    name: "Αναζήτηση Ανταλλακτικών",
    path: "/search-parts",
  },
  {
    icon: LayoutDashboard,
    name: "Επεξεργασία Αποθήκης",
    subItems: [
      {
        icon: Layers2,
        name: "Ορισμός Ομοίων",
        path: "/search-set-similar",
      },
      {
        icon: Pencil,
        name: "Επεξεργασία Ειδών",
        path: "/edit-items",
      },
      {
        icon: SlidersHorizontal,
        name: "Διαχείριση Suffix",
        path: "/suffix-management",
      },
      {
        icon: UsersRound,
        name: "Διαχείριση Group",
        path: "/group-management",
      },
      {
        icon: Handshake,
        name: "Διαχείριση B2B",
        path: "/b2b-management",
      },
      {
        icon: Truck,
        name: "Λίστα Προμηθευτών",
        path: "/suppliers-list",
      },
    ],
  },
  {
    icon: Warehouse,
    name: "Ανατροφοδοσία",
    subItems: [
      {
        icon: Truck,
        name: "Ανατροφοδοσία Καταστήματος",
        path: "/stock-feedback",
      },
      {
        icon: ClipboardList,
        name: "Λίστα Ανατροφοδοσίας",
        path: "/stock-list",
      },
    ],
  },
  {
    icon: GitCompareArrows,
    name: "Ενδοδιακίνηση",
    subItems: [
      {
        icon: GitCompareArrows,
        name: "Ενδοδιακίνηση Ανταλλακτικών",
        path: "/endo/endo-parts",
      },
      {
        icon: Send,
        name: "Εισερχόμενα Αιτήματα",
        path: ENDO_RECEIVED_PATH,
      },
      {
        icon: ClipboardList,
        name: "Εξερχόμενα Αιτήματα",
        path: "/endo/endo-lists-requested",
      },
    ],
  },
  {
    icon: ListTodo,
    name: "Picking",
    subItems: [
      {
        icon: ListTodo,
        name: "Picking List",
        path: PICKING_LIST_PATH,
      },
      {
        icon: ClipboardList,
        name: "Κατάσταση Picking List",
        path: PICKING_LIST_STATUS_PATH,
      },
    ],
  },

  {
    icon: ShoppingBasket,
    name: "Καλάθια Πελατών",
    path: "/all-baskets",
  },
  {
    icon: History,
    name: "Ιστορικό Παραγγελιών",
    path: "/basket-history",
  },
  {
    icon: Settings,
    name: "Διαχείριση",
    subItems: [
      {
        name: "Κεντρικός Εφοδιασμός",
        path: "/company-stock",
        icon: Warehouse,
      },
      {
        name: "Καλάθια Εταιρίας",
        path: "/company-stock-requests",
        icon: ShoppingBasket,
      },
      {
        name: "Αιτήματα Ανατροφοδοσίας",
        path: STOCK_REQUESTS_PATH,
        icon: ClipboardList,
      },
      {
        name: "Αιτήματα Τιμών",
        path: PRICE_REQUESTS_PATH,
        icon: BadgePercent,
      },
      {
        name: "Ανέβασμα Τιμοκαταλόγου",
        path: "/supplier-price-catalog-upload",
        icon: Upload,
      },
      {
        name: "Διαμόρφωση Τιμών",
        path: "/base-price-pur",
        icon: Receipt,
      },
      {
        name: "Βαθμίδες Τιμών",
        path: "/price-tiers",
        icon: Table2,
      },
    ],
  },
];

/** Keeps the pages the user may open and drops groups left without any. */
function filterNavItems(
  items: NavItem[],
  permissions: AuthPermissions | null,
  activeBranch: string | null
): NavItem[] {
  return items.flatMap((item) => {
    if (!item.subItems) {
      return item.path && canAccessPath(permissions, item.path, activeBranch) ? [item] : [];
    }

    const subItems = item.subItems.filter((subItem) =>
      canAccessPath(permissions, subItem.path, activeBranch)
    );
    return subItems.length > 0 ? [{ ...item, subItems }] : [];
  });
}

const collapsibleGroupNames = navItems
  .filter((item) => item.subItems)
  .map((item) => item.name);

function NotificationBadge({ count, compact = false }: { count: number; compact?: boolean }) {
  return (
    <span className={`${compact ? "absolute -right-1 -top-1" : "ml-auto"} min-w-5 shrink-0 rounded-full bg-sky-100 px-1 text-center text-xs font-semibold leading-5 text-slate-700 dark:bg-sky-950 dark:text-slate-200`}>
      <span className="sr-only">Εκκρεμείς ειδοποιήσεις: </span>
      {count}
    </span>
  );
}

const AppSidebar: React.FC<{ notificationCounts: Record<string, number> }> = ({ notificationCounts }) => {
  const { isExpanded, isMobileOpen, closeMobileSidebar } = useSidebar();
  const pathname = usePathname();
  const permissions = useAuthStore((state) => state.permissions);
  const activeBranch = useAuthStore((state) => state.user?.mainBranch ?? null);
  const visibleNavItems = React.useMemo(
    () => filterNavItems(navItems, permissions, activeBranch),
    [activeBranch, permissions]
  );

  React.useEffect(() => {
    closeMobileSidebar();
  }, [pathname, closeMobileSidebar]);
  const isActive = (path: string) => path === pathname;
  const isSidebarExpanded = isExpanded || isMobileOpen;
  const [expandedGroups, setExpandedGroups] = React.useState<
    Record<string, boolean>
  >(() =>
    Object.fromEntries(
      collapsibleGroupNames.map((name) => [name, true])
    )
  );
  const areAllGroupsExpanded = collapsibleGroupNames.every(
    (name) => expandedGroups[name]
  );

  const toggleGroup = (name: string) => {
    setExpandedGroups((current) => ({
      ...current,
      [name]: !current[name],
    }));
  };

  const toggleAllGroups = () => {
    const nextExpandedState = !areAllGroupsExpanded;

    setExpandedGroups(
      Object.fromEntries(
        collapsibleGroupNames.map((name) => [name, nextExpandedState])
      )
    );
  };

  const renderMenuItems = (navItems: NavItem[]) => (
    <ul className="flex flex-col gap-4">
      {navItems.map((nav) => {
        const Icon = nav.icon;
        const isManagement = nav.name === "Διαχείριση";
        const visibleSubItems = nav.subItems;
        const hasActiveSubItem =
          visibleSubItems?.some((subItem) => isActive(subItem.path)) ?? false;
        const hasActivePath = nav.path ? isActive(nav.path) : false;
        const isGroupActive = hasActivePath || hasActiveSubItem;
        const isGroupExpanded = expandedGroups[nav.name] ?? true;
        const count = nav.path ? (notificationCounts[nav.path] ?? 0) : 0;

        if (isManagement) {
          return (
            <li key={nav.name}>
              {isSidebarExpanded ? (
                <div className="rounded-2xl border border-gray-200/60 bg-white/60 p-4 shadow-sm backdrop-blur-sm dark:border-gray-800/60 dark:bg-white/[0.03] max-lg:border-gray-200 max-lg:bg-gray-50 max-lg:backdrop-blur-none dark:max-lg:border-gray-700 dark:max-lg:bg-gray-800/90">
                  <button
                    type="button"
                    onClick={() => toggleGroup(nav.name)}
                    aria-expanded={isGroupExpanded}
                    aria-controls={`sidebar-group-${nav.name}`}
                    className={`-mx-4 -mt-4 flex w-[calc(100%+2rem)] items-center justify-between px-4 py-2 text-left transition-colors hover:bg-brand-100/70 dark:hover:bg-brand-900/30 ${isGroupExpanded
                      ? "mb-3 rounded-t-2xl border-b border-gray-200/60 dark:border-gray-800/60"
                      : "-mb-4 rounded-2xl"
                      } bg-brand-100/40 dark:bg-brand-900/20`}
                  >
                    <div className="flex items-center gap-2">
                      <div className="flex h-7 w-7 items-center justify-center rounded-md bg-brand-500/10 dark:bg-brand-500/20">
                        <Icon className="h-4 w-4 text-brand-600 dark:text-brand-300" />
                      </div>

                      <h3 className="text-[11px] font-semibold uppercase tracking-wider text-brand-700 dark:text-brand-200">
                        {nav.name}
                      </h3>
                    </div>
                    <ChevronDown
                      className={`h-4 w-4 text-brand-600 transition-transform duration-200 dark:text-brand-300 ${isGroupExpanded ? "rotate-180" : ""}`}
                    />
                  </button>

                  {isGroupExpanded && (
                    <div
                      id={`sidebar-group-${nav.name}`}
                      className="flex flex-col gap-1"
                    >
                      {visibleSubItems?.map((subItem) => {
                        const SubItemIcon = subItem.icon;
                        const count = notificationCounts[subItem.path] ?? 0;

                        return (
                          <Link
                            key={subItem.name}
                            href={subItem.path}
                            prefetch={false}
                            className={`group flex items-center gap-2 rounded-lg px-2.5 py-2 text-[13px] transition-all duration-200 active:scale-[0.98]

            ${isActive(subItem.path)
                                ? "bg-white text-brand-700 shadow-sm dark:bg-brand-800/40 dark:text-brand-100"
                                : "text-gray-600 dark:text-gray-400 hover:bg-white/70 hover:text-gray-600 dark:hover:bg-white/[0.05] dark:hover:text-gray-300"}
          `}
                          >
                            <SubItemIcon className="h-3.5 w-3.5 shrink-0" />

                            <span className="whitespace-nowrap font-normal">{subItem.name}</span>
                            {count > 0 && <NotificationBadge count={count} />}
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex flex-col items-center gap-1">
                  <button
                    type="button"
                    onClick={() => toggleGroup(nav.name)}
                    aria-expanded={isGroupExpanded}
                    aria-controls={`sidebar-group-${nav.name}`}
                    aria-label={`${isGroupExpanded ? "Σύμπτυξη" : "Ανάπτυξη"} ${nav.name}`}
                    className={`flex h-10 w-10 items-center justify-center rounded-xl transition-colors ${isGroupActive
                      ? "bg-brand-500 text-white shadow-sm dark:bg-brand-600"
                      : "text-gray-500"
                      }`}
                    title={nav.name}
                  >
                    <Icon className="h-5 w-5" />
                  </button>

                  {isGroupExpanded &&
                    visibleSubItems?.map((subItem) => {
                      const SubItemIcon = subItem.icon;
                      const count = notificationCounts[subItem.path] ?? 0;
                      const label = count > 0 ? `${subItem.name} (${count} εκκρεμή)` : subItem.name;

                      return (
                        <Link
                          key={subItem.name}
                          href={subItem.path}
                          prefetch={false}
                          aria-label={label}
                          title={label}
                          className={`relative flex h-10 w-10 items-center justify-center rounded-xl transition-all duration-200 ${isActive(subItem.path)
                            ? "bg-brand-500 text-white shadow-sm dark:bg-brand-600"
                            : "text-gray-500 hover:bg-white/70 hover:text-brand-600 dark:text-gray-400 dark:hover:bg-white/[0.05] dark:hover:text-gray-300"
                          }`}
                        >
                          <SubItemIcon className="h-4 w-4" />
                          {count > 0 && <NotificationBadge count={count} compact />}
                        </Link>
                      );
                    })}
                </div>
              )}
            </li>
          );
        }

        return (
          <li key={nav.name}>
            {nav.subItems ? (
              nav.path ? (
                <div
                  className={`group flex items-center rounded-xl text-sm transition-all duration-200
                    ${isGroupActive
                      ? "bg-brand-500 text-white shadow-sm dark:bg-brand-600"
                      : "text-gray-600 dark:text-gray-300 hover:bg-white/70 dark:hover:bg-white/[0.05] hover:shadow-sm"} hover:translate-x-[2px]`}
                >
                  <Link
                    href={nav.path}
                    prefetch={false}
                    className="flex min-w-0 flex-1 items-center gap-3 px-3 py-2.5"
                  >
                    <span
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-all
                      ${isGroupActive
                          ? "bg-white/20 text-white"
                          : "text-gray-500 group-hover:bg-brand-50 group-hover:text-brand-600"}
                      `}
                    >
                      <Icon className="h-4 w-4" />
                    </span>

                    {isSidebarExpanded && <span className="whitespace-nowrap">{nav.name}</span>}
                  </Link>
                  {isSidebarExpanded && (
                    <button
                      type="button"
                      onClick={() => toggleGroup(nav.name)}
                      aria-expanded={isGroupExpanded}
                      aria-controls={`sidebar-group-${nav.name}`}
                      aria-label={`${isGroupExpanded ? "Σύμπτυξη" : "Ανάπτυξη"} ${nav.name}`}
                      className="mr-2 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg hover:bg-black/5 dark:hover:bg-white/10"
                    >
                      <ChevronDown
                        className={`h-4 w-4 transition-transform duration-200 ${isGroupExpanded ? "rotate-180" : ""}`}
                      />
                    </button>
                  )}
                </div>
              ) : (
                isSidebarExpanded ? (
                  <div
                    className={`flex w-full items-center gap-2 px-1.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] ${isGroupActive
                      ? "text-brand-700 dark:text-brand-300"
                      : "text-gray-500 dark:text-gray-400"}`}
                  >
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md ${isGroupActive
                        ? "bg-brand-100 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300"
                        : "bg-white/60 text-gray-500 dark:bg-white/[0.04] dark:text-gray-400"}`}
                    >
                      <Icon className="h-4 w-4" />
                    </span>
                    <span className="flex-1 whitespace-nowrap text-left">{nav.name}</span>
                    <button
                      type="button"
                      onClick={() => toggleGroup(nav.name)}
                      aria-expanded={isGroupExpanded}
                      aria-controls={`sidebar-group-${nav.name}`}
                      aria-label={`${isGroupExpanded ? "Σύμπτυξη" : "Ανάπτυξη"} ${nav.name}`}
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md transition-colors hover:bg-white/70 hover:text-brand-700 dark:hover:bg-white/[0.07] dark:hover:text-brand-300"
                    >
                      <ChevronDown
                        className={`h-4 w-4 transition-transform duration-200 ${isGroupExpanded ? "rotate-180" : ""}`}
                      />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => toggleGroup(nav.name)}
                    aria-expanded={isGroupExpanded}
                    aria-controls={`sidebar-group-${nav.name}`}
                    aria-label={`${isGroupExpanded ? "Σύμπτυξη" : "Ανάπτυξη"} ${nav.name}`}
                    title={nav.name}
                    className="group flex w-full justify-center py-1.5"
                  >
                    <span
                      className={`flex h-10 w-10 items-center justify-center rounded-md transition-colors ${isGroupActive
                        ? "bg-brand-100 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300"
                        : "bg-white/60 text-gray-500 group-hover:bg-white dark:bg-white/[0.04] dark:text-gray-400 dark:group-hover:bg-white/[0.07]"}`}
                    >
                      <Icon className="h-4 w-4" />
                    </span>
                  </button>
                )
              )
            ) : (
              nav.path && (
                <Link
                  href={nav.path}
                  prefetch={false}
                  aria-label={count > 0 ? `${nav.name} (${count} εκκρεμή)` : nav.name}
                  className={`group relative flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition-all duration-200
                    ${isActive(nav.path!)
                      ? "bg-brand-500 text-white shadow-sm dark:bg-brand-600"
                      : "text-gray-600 dark:text-gray-300 hover:bg-white/70 dark:hover:bg-white/[0.05] hover:shadow-sm"} hover:translate-x-[2px]`}
                >
                  <span className={`flex items-center justify-center w-8 h-8 rounded-lg transition-all
                  ${isActive(nav.path!)
                      ? "bg-white/20 text-white"
                      : "text-gray-500 group-hover:text-brand-600 group-hover:bg-brand-50"}
                      `}>
                    <Icon className="h-4 w-4" />
                  </span>

                  {isSidebarExpanded && (
                    <span className="whitespace-nowrap">{nav.name}</span>
                  )}
                  {count > 0 && <NotificationBadge count={count} compact={!isSidebarExpanded} />}
                </Link>
              )
            )}

            {nav.subItems && isGroupExpanded && (
              <ul
                id={`sidebar-group-${nav.name}`}
                className={isSidebarExpanded
                  ? "mt-1 ml-3 space-y-1 border-l-2 border-gray-200 pl-2 dark:border-gray-800"
                  : "mt-2 flex flex-col items-center gap-1"}
              >
                {visibleSubItems?.map((subItem) => {
                  const SubItemIcon = subItem.icon;
                  const count = notificationCounts[subItem.path] ?? 0;
                  const label = count > 0 ? `${subItem.name} (${count} εκκρεμή)` : subItem.name;

                  return (
                    <li key={subItem.name}>
                      <Link
                        href={subItem.path}
                        prefetch={false}
                        aria-label={label}
                        title={label}
                        className={`group relative flex items-center rounded-lg text-[13px] transition-all duration-200 ${isSidebarExpanded
                          ? "gap-1.5 whitespace-nowrap px-1.5 py-2"
                          : "h-10 w-10 justify-center"
                          }
                            ${isActive(subItem.path)
                            ? isSidebarExpanded
                              ? "bg-white text-brand-700 shadow-sm dark:bg-brand-800/40 dark:text-brand-100"
                              : "bg-brand-500 text-white shadow-sm dark:bg-brand-600"
                            : "text-gray-600 dark:text-gray-400 hover:bg-white/70 hover:text-gray-600 dark:hover:bg-white/[0.05] dark:hover:text-gray-300"}
                            `}
                      >
                        <SubItemIcon className={`${isSidebarExpanded ? "h-3.5 w-3.5" : "h-4 w-4"} shrink-0`} />
                        {isSidebarExpanded && (
                          <span className="whitespace-nowrap font-normal">{subItem.name}</span>
                        )}
                        {count > 0 && <NotificationBadge count={count} compact={!isSidebarExpanded} />}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </li>
        );
      })}
    </ul>
  );

  return (
    <aside
      className={[
        "fixed z-[60] flex flex-col overflow-hidden text-gray-900 transition-all duration-300 ease-in-out dark:text-gray-100",
        "max-lg:top-16 max-lg:bottom-0 max-lg:left-0 max-lg:w-[min(19.5rem,calc(100vw-2rem))] max-lg:max-h-none max-lg:rounded-none max-lg:rounded-r-2xl max-lg:border-0 max-lg:border-r max-lg:border-gray-200 max-lg:bg-white max-lg:px-4 max-lg:shadow-2xl max-lg:backdrop-blur-none dark:max-lg:border-gray-800 dark:max-lg:bg-gray-900",
        "lg:top-2 lg:left-2 lg:h-screen lg:max-h-none lg:rounded-2xl lg:border lg:border-gray-200/60 lg:bg-brand-100/40 lg:px-5 lg:shadow-sm lg:backdrop-blur-sm dark:lg:border-gray-800 dark:lg:bg-white/[0.03] dark:lg:shadow-none",
        isSidebarExpanded ? "w-[290px]" : "w-[90px]",
        isMobileOpen
          ? "max-lg:translate-x-0 max-lg:pointer-events-auto"
          : "max-lg:-translate-x-full max-lg:pointer-events-none",
        "lg:translate-x-0",
      ].join(" ")}
    >
      <div
        className={`flex py-5 lg:py-8 ${isSidebarExpanded ? "justify-start" : "lg:justify-center"
          }`}
      >
        <Link href="/" prefetch={false}>
          <div
            className={`relative h-10 transition-all duration-300 ${isSidebarExpanded ? "w-[150px]" : "w-10"
              }`}
          >
            <Image
              className={`absolute left-0 top-1/2 -translate-y-1/2 dark:hidden transition-opacity duration-200 ${isSidebarExpanded ? "opacity-100" : "opacity-0 pointer-events-none"
                }`}
              src="/images/logo/logo.png"
              alt="Logo"
              width={154}
              height={32}
              loading="eager"
              style={{ width: "150px", height: "auto" }}
            />
            <Image
              className={`absolute left-0 top-1/2 -translate-y-1/2 hidden dark:block transition-opacity duration-200 ${isSidebarExpanded ? "opacity-100" : "opacity-0 pointer-events-none"
                }`}
              src="/images/logo/logo-dark.png"
              alt="Logo"
              width={154}
              height={32}
              style={{ width: "150px", height: "auto" }}
            />
            <Image
              className={`absolute left-0 top-1/2 -translate-y-1/2 transition-opacity duration-200 ${isSidebarExpanded ? "opacity-0 pointer-events-none" : "opacity-100"
                }`}
              src="/images/logo/logo-icon.png"
              alt="Logo"
              width={40}
              height={40}
            />
          </div>
        </Link>
      </div>
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto duration-300 ease-linear no-scrollbar">
        <nav className="mb-6">
          <div className="flex flex-col gap-4">
            <div>
              <div
                className={`mb-4 flex min-h-8 items-center ${isSidebarExpanded ? "justify-between" : "justify-center"}`}
              >
                <h2 className="flex text-xs uppercase leading-[20px] text-gray-400">
                  {isSidebarExpanded ? (
                    "Menu"
                  ) : (
                    <MoreHorizontal className="h-5 w-5" />
                  )}
                </h2>
                {isSidebarExpanded && (
                  <button
                    type="button"
                    onClick={toggleAllGroups}
                    aria-label={
                      areAllGroupsExpanded
                        ? "Σύμπτυξη όλων των ομάδων"
                        : "Ανάπτυξη όλων των ομάδων"
                    }
                    title={
                      areAllGroupsExpanded
                        ? "Σύμπτυξη όλων"
                        : "Ανάπτυξη όλων"
                    }
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-gray-400 transition-colors hover:bg-white/70 hover:text-brand-600 dark:hover:bg-white/[0.05] dark:hover:text-gray-200"
                  >
                    {areAllGroupsExpanded ? (
                      <ListChevronsDownUp className="h-4 w-4" />
                    ) : (
                      <ListChevronsUpDown className="h-4 w-4" />
                    )}
                  </button>
                )}
              </div>
              {renderMenuItems(visibleNavItems)}
            </div>
          </div>
        </nav>
      </div>
    </aside>
  );
};

export default AppSidebar;
