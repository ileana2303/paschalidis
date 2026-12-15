"use client";
import type React from "react";
import { useEffect, useRef } from "react";

interface DropdownProps {
  isOpen: boolean;
  onClose: () => void;
  children: React.ReactNode;
  className?: string;
  /** Below `lg`, pin the panel to the viewport instead of the trigger. */
  mobileViewportPanel?: boolean;
}

export const Dropdown: React.FC<DropdownProps> = ({
  isOpen,
  onClose,
  children,
  className = "",
  mobileViewportPanel = false,
}) => {
  const dropdownRef = useRef<HTMLDivElement>(null);

 useEffect(() => {
  const handleClickOutside = (event: MouseEvent) => {
    if (
      dropdownRef.current &&
      !dropdownRef.current.contains(event.target as Node) &&
      !(event.target as HTMLElement).closest('.dropdown-toggle')
    ) {
      onClose();
    }
  };

  document.addEventListener("mousedown", handleClickOutside);
  return () => {
    document.removeEventListener("mousedown", handleClickOutside);
  };
}, [onClose]);


  if (!isOpen) return null;

  const positionClassName = mobileViewportPanel
    ? "fixed inset-x-3 top-[3.75rem] sm:left-auto lg:absolute lg:right-0 lg:top-auto lg:mt-2"
    : "absolute right-0 mt-2";

  return (
    <div
      ref={dropdownRef}
      className={`z-40 rounded-xl border border-gray-200 bg-white shadow-theme-lg dark:border-gray-800 dark:bg-gray-dark ${positionClassName} ${className}`}
    >
      {children}
    </div>
  );
};
