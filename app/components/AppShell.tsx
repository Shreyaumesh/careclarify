"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  House,
  FileText,
  ScanLine,
  Scan,
  TrendingUp,
  UserRound,
  HeartPulse,
  Lightbulb,
  MessageCircle,
} from "lucide-react";
import type { ReactNode } from "react";
import { navigationTranslations, shellTranslations } from "@/lib/language-preference";
import { LanguageProvider, useLanguage } from "./LanguageProvider";

const navigation = [
  { label: "Home", href: "/dashboard", icon: House },
  { label: "Reports", href: "/dashboard/reports", icon: FileText },
  { label: "Health Story", href: "/dashboard/health-story", icon: HeartPulse },
  { label: "Analyze", href: "/", icon: ScanLine },
  { label: "X-Ray", href: "/dashboard/xray", icon: Scan },
  { label: "Trends", href: "/dashboard/trends", icon: TrendingUp },
  { label: "Insights", href: "/dashboard/insights", icon: Lightbulb },
  { label: "Ask CareClarify", href: "/dashboard/ask", icon: MessageCircle },
  { label: "Profile", href: "/dashboard/profile", icon: UserRound },
];

export default function AppShell({
  children,
}: {
  children: ReactNode;
}) {
  const pathname = usePathname();
  return <LanguageProvider>{pathname === "/login" ? children : <ShellContent pathname={pathname}>{children}</ShellContent>}</LanguageProvider>;
}

function ShellContent({ children, pathname }: { children: ReactNode; pathname: string }) {
  const language = useLanguage();
  const t = shellTranslations[language];


  const isActive = (href: string) => {
    if (href === "/" || href === "/dashboard") {
      return pathname === href;
    }

    return pathname === href || pathname.startsWith(href + "/");
  };

  return (
    <div className="min-h-screen bg-[var(--cc-bg)] text-[var(--cc-text)]">
      {/* TOP HEADER */}
      <header className="careclarify-topbar sticky top-0 z-50 border-b border-[var(--cc-border)] bg-[var(--cc-bg-secondary)]/95 backdrop-blur">
        <div className="flex h-14 items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link href="/dashboard" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center bg-[var(--cc-primary)] text-[var(--cc-text)]">
              <HeartPulse size={22} />
            </div>

            <div>
              <p className="text-base font-bold tracking-tight text-[var(--cc-text)]">
                CareClarify
              </p>
              <p className="text-[10px] font-semibold tracking-wider text-[var(--cc-text-muted)]">
                HEALTH COMPANION
              </p>
            </div>
          </Link>

          <div className="hidden items-center gap-2 border border-[var(--cc-border)] bg-[var(--cc-surface)] px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.08em] text-[var(--cc-text-muted)] sm:flex">
            <span className="h-1.5 w-1.5 bg-[var(--cc-amber)]" />
            {t.evidence}
          </div>

          <Link
            href="/dashboard/profile"
            className="flex h-8 w-8 items-center justify-center border border-[var(--cc-border)] bg-[var(--cc-primary-soft)] text-xs font-bold text-[var(--cc-primary)] transition hover:bg-[var(--cc-primary-muted)]"
            title={t.account}
            aria-label={t.account}
          >
            U
          </Link>
        </div>
      </header>

      {/* DESKTOP SIDEBAR + PAGE CONTENT */}
      <div className="flex min-h-[calc(100vh-56px)]">
        <aside className="sticky top-14 hidden h-[calc(100vh-56px)] w-60 shrink-0 flex-col border-r border-[#285548] bg-[#103D32] px-4 py-6 text-white md:flex lg:w-64 lg:px-5">
          <p className="mb-4 px-3 text-[10px] font-bold uppercase tracking-[0.16em] text-[#B8D3C4]">
            {t.workspace}
          </p>

          <nav className="flex flex-col gap-1" aria-label="Main navigation">
            {navigation.map((item, index) => {
              const active = isActive(item.href);
              const Icon = item.icon;

              return (
                <Link
                  key={item.label}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`group relative flex min-h-10 items-center gap-3 border-l-2 px-3 text-sm transition-all ${
                    active
                      ? "border-[#D5F5A5] bg-[#B8E986] font-bold text-[#103D32] shadow-md"
                      : "border-transparent font-semibold text-[#D8E8DF] hover:bg-[#1C5142] hover:text-white"
                  }`}
                >
                  <Icon size={19} strokeWidth={active ? 2.4 : 1.8} />
                  <span>{navigationTranslations[language][index]}</span>

                </Link>
              );
            })}
          </nav>

          <div className="mt-auto border-t border-[var(--cc-border)] pt-4">
            <div className="mb-2 flex h-9 w-9 items-center justify-center rounded-lg bg-[#245B49] text-[#B8E986]">
              <HeartPulse size={19} />
            </div>
            <p className="text-xs font-bold text-white">
              {t.healthTitle}
            </p>
            <p className="mt-1 text-[11px] leading-relaxed text-[#C4D9CC]">
              {t.healthCopy}
            </p>
          </div>
        </aside>

        {/* MAIN PAGE CONTENT */}
        <main className="min-h-[calc(100vh-56px)] min-w-0 flex-1 px-4 pb-28 pt-5 sm:px-6 sm:pt-7 md:pb-8 lg:px-8">
          <div className="mx-auto w-full max-w-none">
            {children}
          </div>
        </main>
      </div>

      {/* MOBILE BOTTOM NAVIGATION */}
      <nav
        className="fixed inset-x-0 bottom-0 z-50 border-t border-[#285548] bg-[#103D32] pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
        aria-label="Mobile navigation"
      >
        <div className="mx-auto grid max-w-lg grid-cols-9">
          {navigation.map((item, index) => {
            const active = isActive(item.href);
            const Icon = item.icon;

            return (
              <Link
                key={item.label}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`relative flex min-h-[62px] flex-col items-center justify-center gap-1 text-[10px] transition ${
                  active
                    ? "font-bold text-[#B8E986]"
                    : "font-semibold text-[#D8E8DF]"
                }`}
              >
                <Icon size={20} strokeWidth={active ? 2.5 : 1.8} />
                <span>{navigationTranslations[language][index]}</span>

                {active && (
                  <span className="absolute bottom-0 h-0.5 w-7 bg-[var(--cc-amber)]" />
                )}
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
