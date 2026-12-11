"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { canAccessPath } from "@/lib/auth/permissions";
import type { AuthPermissions } from "@/lib/auth/types";

const SEARCH_PARTS_PATH = "/search-parts";
const SEARCH_CUSTOMER_PATH = "/search-customer";

function shouldIgnoreShortcutTarget(element: Element | null): boolean {
  if (!element || !(element instanceof HTMLElement)) {
    return false;
  }

  if (element.closest('[role="dialog"]')) {
    return true;
  }

  const tagName = element.tagName.toLowerCase();
  return tagName === "textarea" || element.isContentEditable;
}

export function useAdminKeyboardShortcuts(
  permissions: AuthPermissions | null,
  activeBranch: string | null
) {
  const router = useRouter();

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) {
        return;
      }

      let path: string | null = null;
      if (event.key === "F2") {
        path = SEARCH_PARTS_PATH;
      } else if (event.key === "F4") {
        path = SEARCH_CUSTOMER_PATH;
      }

      if (!path) {
        return;
      }

      if (shouldIgnoreShortcutTarget(document.activeElement)) {
        return;
      }

      if (!canAccessPath(permissions, path, activeBranch)) {
        return;
      }

      event.preventDefault();
      router.push(path);
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [activeBranch, permissions, router]);
}