import "./globals.css";
import "flatpickr/dist/flatpickr.css";
import "react-day-picker/style.css";
import type { Metadata, Viewport } from "next";
import { SidebarProvider } from "@/context/SidebarContext";
import { ThemeProvider } from "@/context/ThemeContext";
import { QueryProvider } from "@/app/providers/QueryProvider";
import { PwaRegistrar } from "@/components/pwa/pwa-registrar";
import { Toaster } from "react-hot-toast";

export const metadata: Metadata = {
  applicationName: "Oval",
  appleWebApp: {
    capable: true,
    title: "Oval",
    statusBarStyle: "default",
  },
  icons: {
    apple: "/pwa/icon-192.png",
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#465fff" },
    { media: "(prefers-color-scheme: dark)", color: "#111827" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="el-GR" suppressHydrationWarning>
      <body
        suppressHydrationWarning
        className="bg-white dark:bg-gray-900"
      >
        <QueryProvider>
          <ThemeProvider>
            <SidebarProvider>
              <PwaRegistrar />
              {children}
              <Toaster
                position="bottom-center"
                containerStyle={{ zIndex: 100000 }}
                toastOptions={{
                  duration: 3200,
                  success: {
                    style: {
                      border: "1px solid #a7f3d0",
                      background: "#ecfdf5",
                      color: "#065f46",
                    },
                  },
                  error: {
                    style: {
                      border: "1px solid #fecaca",
                      background: "#fef2f2",
                      color: "#991b1b",
                    },
                  },
                }}
              />
            </SidebarProvider>
          </ThemeProvider>
        </QueryProvider>
      </body>
    </html>
  );
}
