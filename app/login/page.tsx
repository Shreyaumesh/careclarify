"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { HeartPulse, ArrowRight, ShieldCheck } from "lucide-react";
import { useLanguage } from "@/app/components/LanguageProvider";
import { authTranslations } from "@/lib/language-preference";

export default function LoginPage() {
  const language = useLanguage();
  const t = authTranslations[language];
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleGoogleSignIn = async () => {
    setLoading(true);
    setError("");

    try {
      await signIn("google", { callbackUrl: "/dashboard" });
    } catch {
      setError(t.signInError);
      setLoading(false);
    } finally {
      // Successful OAuth sign-in redirects away before this branch is observed.
    }
  };

  return (
    <main className="min-h-screen bg-[var(--cc-bg)] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-[var(--cc-surface)] border border-[var(--cc-border)] rounded-3xl p-8 shadow-sm">
        <div className="flex flex-col items-center text-center mb-8">
          <div className="h-12 w-12 rounded-2xl bg-[var(--cc-primary)] flex items-center justify-center text-white mb-4 shadow-sm">
            <HeartPulse size={28} />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--cc-text)]">
            {t.welcome}
          </h1>
          <p className="text-sm text-[var(--cc-text-muted)] mt-1">
            {t.companion}
          </p>
        </div>

        <div className="space-y-4">
          {error && (
            <div className="p-3 bg-[var(--cc-critical-bg)] border border-red-200 text-[var(--cc-critical)] text-xs rounded-xl">
              {error}
            </div>
          )}

          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={loading}
            className="w-full mt-2 flex items-center justify-center gap-2 bg-[var(--cc-primary)] hover:bg-[var(--cc-primary-hover)] text-white font-semibold py-3.5 px-4 rounded-xl shadow-sm transition disabled:opacity-60 text-sm"
          >
            {loading ? t.redirecting : t.continueGoogle}
            <ArrowRight size={16} />
          </button>
          <p className="text-xs text-center text-[var(--cc-text-muted)]">
            {t.verified}
          </p>
        </div>

        <div className="mt-8 pt-6 border-t border-[var(--cc-border)] flex items-center gap-2 text-xs text-[var(--cc-text-muted)] justify-center">
          <ShieldCheck size={16} className="text-[var(--cc-primary)]" />
          <span>{t.privacy}</span>
        </div>
      </div>
    </main>
  );
}
