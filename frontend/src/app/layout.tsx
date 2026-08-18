import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import Script from "next/script";
import "./globals.css";
import Providers from "./providers";

const inter = Inter({ subsets: ["latin"], variable: "--font-sans" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono" });

export const metadata: Metadata = {
  title: "Factory HRMS — Enterprise Workforce ERP",
  description: "High-density multi-shift manufacturing HR management system",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <head>
        {/* Applies the persisted theme before first paint, so a light-mode user on a hard
            refresh never sees the server-rendered "dark" default flash in. Must stay in sync
            with the zustand persist key/shape in src/store/useWorkforceStore.ts. */}
        <Script
          id="hrms-theme-init"
          strategy="beforeInteractive"
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var raw=localStorage.getItem("hrms-theme-storage");if(!raw)return;var mode=JSON.parse(raw).state.mode;var root=document.documentElement;if(mode==="light"){root.classList.remove("dark");root.classList.add("light");}else{root.classList.add("dark");root.classList.remove("light");}}catch(e){}})()`,
          }}
        />
      </head>
      <body className={`${inter.variable} ${mono.variable} font-sans antialiased selection:bg-blue-500/30 selection:text-blue-200`}>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
