"use client";
import { ThemeToggleButton } from "@/components/template-components/common/ThemeToggleButton";
import UserDropdown from "@/components/header/UserDropdown";
import BranchToggle from "@/components/header/BranchToggle";
import NotificationDropdown from "@/components/header/NotificationDropdown";
import { useSidebar } from "@/context/SidebarContext";
import { Ellipsis, Menu, X } from "@/lib/icons/lucide";
import type { AppNotification } from "@/lib/notifications";
import React, { useState } from "react";

const AppHeader: React.FC<{ notifications?: { items: AppNotification[]; hasLoaded: boolean } }> = ({
  notifications,
}) => {
  const [isApplicationMenuOpen, setApplicationMenuOpen] = useState(false);

  const { isMobileOpen, toggleSidebar, toggleMobileSidebar } = useSidebar();

  const handleToggle = () => {
    if (window.innerWidth >= 1024) {
      toggleSidebar();
    } else {
      toggleMobileSidebar();
    }
  };

  const toggleApplicationMenu = () => {
    setApplicationMenuOpen(!isApplicationMenuOpen);
  };

  return (
    <header className="z-99999 flex w-full flex-col border-b border-gray-200/40 bg-white dark:border-gray-800 dark:bg-gray-900 max-lg:fixed max-lg:inset-x-0 max-lg:top-0 lg:sticky lg:top-0">
      <div className="flex w-full items-center gap-x-2 px-3 py-3 sm:gap-x-3 lg:px-6 lg:py-4">
        <button
          type="button"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border-gray-200 text-gray-500 dark:border-gray-800 dark:text-gray-400 lg:h-11 lg:w-11 lg:border"
          onClick={handleToggle}
          aria-label="Toggle Sidebar"
        >
          {isMobileOpen ? <X className="h-6 w-6" /> : <Menu className="h-4 w-4" />}
        </button>

        <div className="ml-auto flex min-w-0 flex-1 items-center justify-end gap-2 sm:gap-3">
          {notifications && <NotificationDropdown {...notifications} />}
          <BranchToggle />
          <div className="hidden items-center gap-2 2xsm:gap-3 lg:flex">
            <ThemeToggleButton />
            <UserDropdown />
          </div>
          <button
            type="button"
            onClick={toggleApplicationMenu}
            aria-label="Μενού χρήστη"
            aria-expanded={isApplicationMenuOpen}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-gray-700 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-gray-800 lg:hidden"
          >
            <Ellipsis className="h-6 w-6" aria-hidden="true" />
          </button>
        </div>
      </div>

      {isApplicationMenuOpen && (
        <div className="flex items-center justify-end gap-2 border-t border-gray-200 px-3 py-2 dark:border-gray-800 lg:hidden">
          <ThemeToggleButton />
          <UserDropdown />
        </div>
      )}
    </header>
  );
};

export default AppHeader;