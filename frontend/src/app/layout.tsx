import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import Providers from "./providers";

const inter = Inter({ subsets: ["latin"], variable: "--font-sans" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono" });

export const metadata: Metadata = {
  title: "Factory HRMS — Enterprise Workforce ERP",
  description: "High-density multi-shift manufacturing HR management system",
};

// Server renders type="text/javascript" (executable, runs synchronously during HTML parsing,
// before React or first paint) and the client renders type="text/plain" (inert). Without this
// toggle, React logs "Encountered a script tag while rendering React component" whenever this
// subtree re-renders on the client (e.g. React Strict Mode's dev-only remount) — see
// node_modules/next/dist/docs/01-app/02-guides/preventing-flash-before-hydration.md
// ("React also warns in development when rendering produces <script> tags"). suppressHydrationWarning
// silences the resulting type mismatch, which is expected and harmless.
function InlineScript({ id, html }: { id: string; html: string }) {
  return (
    <script
      id={id}
      type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

// DO NOT DELETE THIS SCRIPT. It applies the persisted theme before first paint, so a light-mode
// user on a hard refresh never sees the server-rendered "dark" default flash in. Must stay in
// sync with the zustand persist key/shape read in src/store/useWorkforceStore.ts. A prior "fix"
// deleted this outright to silence the dev console warning it triggers, which silently forced
// everyone onto dark mode instead — the warning is expected (see InlineScript above) and does
// not mean the script is broken.
const THEME_INIT_SCRIPT = `(function(){try{var raw=localStorage.getItem("hrms-theme-storage");if(!raw)return;var mode=JSON.parse(raw).state.mode;var root=document.documentElement;if(mode==="light"){root.classList.remove("dark");root.classList.add("light");}else{root.classList.add("dark");root.classList.remove("light");}}catch(e){}})()`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <head>
        <InlineScript id="hrms-theme-init" html={THEME_INIT_SCRIPT} />
      </head>
      <body className={`${inter.variable} ${mono.variable} font-sans antialiased selection:bg-blue-500/30 selection:text-blue-200`}>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
