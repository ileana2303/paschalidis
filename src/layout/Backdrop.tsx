import { useSidebar } from "@/context/SidebarContext";
import React from "react";

const Backdrop: React.FC = () => {
  const { isMobileOpen, toggleMobileSidebar } = useSidebar();

  if (!isMobileOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[55] bg-gray-900/65 backdrop-blur-[2px] lg:hidden"
      onClick={toggleMobileSidebar}
    />
  );
};

export default Backdrop;
