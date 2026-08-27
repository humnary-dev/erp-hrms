import React from "react";
import Sidebar from "@/components/layout/Sidebar";
import Header from "@/components/layout/Header";
import AuthGate from "@/components/auth/AuthGate";
import { LocaleProvider } from "@/i18n/provider";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <AuthGate>
      <LocaleProvider>
        <div className="flex h-screen w-screen overflow-hidden bg-slate-100 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
          <Sidebar />
          <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
            <Header />
            <main className="flex-1 overflow-y-auto [scrollbar-gutter:stable] bg-slate-100 dark:bg-slate-950 p-6 transition-colors">
              {children}
            </main>
          </div>
        </div>
      </LocaleProvider>
    </AuthGate>
  );
}