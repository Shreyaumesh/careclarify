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

  if (pathname === "/login") {
    return <>{children}</>;
  }

  const isActive = (href: string) => {
    if (href === "/" || href === "/dashboard") {
      return pathname === href;
    }

    return pathname === href || pathname.startsWith(href + "/");
  };

  return (
    <div className="min-h-screen bg-[var(--cc-bg)] text-[var(--cc-text)]">
      {/* TOP HEADER */}
      <header className="sticky top-0 z-50 border-b border-[var(--cc-border)] bg-[var(--cc-bg-secondary)]/95 backdrop-blur">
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
            Evidence-Grounded Health AI
          </div>

          <Link
            href="/dashboard/profile"
            className="flex h-8 w-8 items-center justify-center border border-[var(--cc-border)] bg-[var(--cc-primary-soft)] text-xs font-bold text-[var(--cc-primary)] transition hover:bg-[var(--cc-primary-muted)]"
            title="Account & Family Profiles"
            aria-label="Account and Family Profiles"
          >
            U
          </Link>
        </div>
      </header>

      {/* DESKTOP SIDEBAR + PAGE CONTENT */}
      <div className="flex min-h-[calc(100vh-56px)]">
        <aside className="sticky top-14 hidden h-[calc(100vh-56px)] w-60 shrink-0 flex-col border-r border-[var(--cc-border)] bg-[var(--cc-bg-secondary)] px-4 py-6 md:flex lg:w-64 lg:px-5">
          <p className="mb-4 px-3 text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--cc-text-muted)]">
            Workspace
          </p>

          <nav className="flex flex-col gap-1" aria-label="Main navigation">
            {navigation.map((item) => {
              const active = isActive(item.href);
              const Icon = item.icon;

              return (
                <Link
                  key={item.label}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`group relative flex min-h-10 items-center gap-3 border-l-2 px-3 text-sm transition-all ${
                    active
                      ? "border-[var(--cc-amber)] bg-[var(--cc-primary)] font-semibold text-[var(--cc-text)]"
                      : "border-transparent font-medium text-[var(--cc-text-muted)] hover:bg-[var(--cc-surface)] hover:text-[var(--cc-text)]"
                  }`}
                >
                  <Icon size={19} strokeWidth={active ? 2.4 : 1.8} />
                  <span>{item.label}</span>

                </Link>
              );
            })}
          </nav>

          <div className="mt-auto border-t border-[var(--cc-border)] pt-4">
            <div className="mb-2 flex h-9 w-9 items-center justify-center bg-[var(--cc-primary-soft)] text-[var(--cc-amber)]">
              <HeartPulse size={19} />
            </div>
            <p className="text-xs font-bold text-[var(--cc-text)]">
              Your health, understood.
            </p>
            <p className="mt-1 text-[11px] leading-relaxed text-[var(--cc-text-muted)]">
              Clear explanations to help you prepare for informed conversations with your doctor.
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
        className="fixed inset-x-0 bottom-0 z-50 border-t border-[var(--cc-border)] bg-[var(--cc-bg-secondary)]/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
        aria-label="Mobile navigation"
      >
        <div className="mx-auto grid max-w-lg grid-cols-9">
          {navigation.map((item) => {
            const active = isActive(item.href);
            const Icon = item.icon;

            return (
              <Link
                key={item.label}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`relative flex min-h-[62px] flex-col items-center justify-center gap-1 text-[10px] transition ${
                  active
                    ? "font-semibold text-[var(--cc-amber)]"
                    : "font-medium text-[var(--cc-text-muted)]"
                }`}
              >
                <Icon size={20} strokeWidth={active ? 2.5 : 1.8} />
                <span>{item.label}</span>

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
