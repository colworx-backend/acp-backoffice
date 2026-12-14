"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  HeartPulse,
  LifeBuoy,
  LogOut,
  Menu,
  RefreshCw,
  ScrollText,
  X,
} from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { acplusUiClasses } from "@/lib/design-system";
import { getPageSubtitle, getPageTitle } from "@/lib/page-meta";
import { emitBackofficeRefresh } from "@/lib/refresh";

const NAV = [
  { href: "/activity", label: "Activity", icon: Activity },
  { href: "/health", label: "Health", icon: HeartPulse },
  { href: "/logs", label: "Logs", icon: ScrollText },
  { href: "/support", label: "Support", icon: LifeBuoy },
] as const;

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const title = getPageTitle(pathname);
  const subtitle = getPageSubtitle(pathname);

  function logout() {
    router.replace("/login");
  }

  function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
    return (
      <nav className="flex flex-1 flex-col gap-1 overflow-y-auto px-3 py-3">
        {NAV.map(({ href, label, icon: Icon }) => {
          const active =
            pathname === href || pathname.startsWith(`${href}/`);
          return (
            <Link
              key={href}
              href={href}
              onClick={onNavigate}
              className={cn(
                "group relative flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors duration-200",
                active
                  ? "text-white"
                  : "text-gray-600 hover:bg-gray-100 hover:text-gray-900",
              )}
            >
              {active ? (
                <span className="absolute inset-0 rounded-lg bg-acplus-gradient shadow-md" />
              ) : null}
              <Icon
                className={cn(
                  "relative z-10 h-5 w-5 shrink-0",
                  active
                    ? "text-white"
                    : "text-gray-500 group-hover:text-acplus-teal",
                )}
              />
              <span className="relative z-10">{label}</span>
            </Link>
          );
        })}
      </nav>
    );
  }

  return (
    <div className="flex min-h-screen overflow-hidden bg-acplus-page">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-slate-200 bg-white shadow-lg md:flex">
        <div className="flex h-[4.375rem] shrink-0 items-center px-4">
          <div className="relative h-12 w-48">
            <Image
              src="/acplus-logo.jpg"
              alt="ACPlus"
              fill
              className="object-contain object-left"
              priority
            />
          </div>
        </div>
        <div className="px-4 pb-2">
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-acplus-teal">
            Backoffice
          </p>
          <p className="mt-0.5 text-xs text-slate-500">View-only · delivery ops</p>
        </div>
        <NavLinks />
        <div className="border-t border-slate-200 p-3">
          <button
            type="button"
            onClick={logout}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-gray-600 transition hover:bg-gray-100 hover:text-gray-900"
          >
            <LogOut className="h-5 w-5 text-gray-500" />
            Logout
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col md:pl-64">
        <header className="sticky top-0 z-30 flex flex-col border-b border-slate-200 bg-white px-4 shadow-sm md:px-6">
          <div className="flex min-h-16 items-center gap-4 py-3">
            <button
              type="button"
              className="inline-flex size-10 shrink-0 items-center justify-center rounded-full border-2 border-gray-300 bg-white text-gray-700 shadow-sm md:hidden"
              aria-label="Open menu"
              onClick={() => setMobileOpen(true)}
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <h1 className={acplusUiClasses.pageTitle}>{title}</h1>
              <p className={acplusUiClasses.pageSubtitle}>{subtitle}</p>
            </div>
            <button
              type="button"
              onClick={() => emitBackofficeRefresh()}
              className="hidden h-10 items-center gap-2 rounded-full border-2 border-gray-300 bg-white px-4 text-sm font-medium text-gray-700 shadow-sm transition hover:border-gray-400 hover:bg-gray-50 md:inline-flex"
              title="Reload data for this page"
            >
              <RefreshCw className="h-4 w-4" />
              Refresh
            </button>
            <button
              type="button"
              onClick={logout}
              className="hidden h-10 items-center rounded-full border-2 border-gray-300 bg-white px-5 text-sm font-medium text-gray-700 shadow-sm transition hover:border-gray-400 hover:bg-gray-50 md:inline-flex"
            >
              Logout
            </button>
          </div>
        </header>

        {mobileOpen ? (
          <div className="fixed inset-0 z-50 md:hidden">
            <button
              type="button"
              className="absolute inset-0 bg-black/40"
              aria-label="Close menu"
              onClick={() => setMobileOpen(false)}
            />
            <div className="absolute left-0 top-0 flex h-full w-64 flex-col bg-white shadow-xl">
              <div className="flex h-[4.375rem] items-center justify-between gap-2 border-b border-slate-200 px-4">
                <div className="relative h-10 w-36">
                  <Image
                    src="/acplus-logo.jpg"
                    alt="ACPlus"
                    fill
                    className="object-contain object-left"
                  />
                </div>
                <button
                  type="button"
                  className="rounded-lg p-2 hover:bg-gray-100"
                  onClick={() => setMobileOpen(false)}
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <NavLinks onNavigate={() => setMobileOpen(false)} />
            </div>
          </div>
        ) : null}

        <main className="min-w-0 flex-1 overflow-y-auto px-4 py-4 md:px-6 md:py-6">
          <div className="mx-auto w-full max-w-[107.5rem]">
            <div className={acplusUiClasses.pageShell}>{children}</div>
          </div>
        </main>
      </div>
    </div>
  );
}
