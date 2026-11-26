import React from "react";
import type { Metadata, Viewport } from "next";
import "./globals.css";
import AppShell from "./components/AppShell";

export const metadata: Metadata = {
  title: "CareClarify — Your Personal AI Health Companion",
  description:
    "Understand, track, verify, and discuss your medical reports with AI-powered clarity.",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "CareClarify",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full font-sans selection:bg-[var(--cc-primary-soft)] selection:text-[var(--cc-primary)]">
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
