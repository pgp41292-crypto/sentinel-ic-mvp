import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";
import Banner from "@/components/Banner";
import UserSwitcher from "@/components/UserSwitcher";
import { CurrentUserProvider } from "@/components/CurrentUserContext";

export const metadata: Metadata = {
  title: "Sentinel-IC — Insider Control-Circumvention Sentinel",
  description:
    "MVP prototype: detects insider control-circumvention (maker-checker bypass, mandate diversion) on institutional bank accounts, on synthetic data.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <CurrentUserProvider>
          <Banner />
          <header className="border-b border-slate-200 bg-white">
            <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
              <Link href="/" className="flex items-baseline gap-2">
                <span className="text-lg font-bold tracking-tight text-slate-900">Sentinel-IC</span>
                <span className="text-xs text-slate-500">insider control-circumvention sentinel</span>
              </Link>
              <nav className="flex flex-wrap items-center gap-4 text-sm font-medium text-slate-600">
                <Link href="/demo" className="hover:text-slate-900">
                  Run the demo
                </Link>
                <Link href="/queue" className="hover:text-slate-900">
                  Case queue
                </Link>
                <Link href="/audit" className="hover:text-slate-900">
                  Audit trail
                </Link>
                <UserSwitcher />
              </nav>
            </div>
          </header>
          <main className="mx-auto max-w-6xl px-4 py-8">{children}</main>
          <footer className="mx-auto max-w-6xl px-4 py-8 text-xs text-slate-400">
            Sentinel-IC MVP prototype — deterministic rules + traditional ML/graph analytics detect;
            GenAI only narrates, explains, and drafts. It never blocks, approves, or executes.
          </footer>
        </CurrentUserProvider>
      </body>
    </html>
  );
}
