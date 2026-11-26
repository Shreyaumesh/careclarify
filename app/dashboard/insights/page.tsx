"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Lightbulb, ArrowLeft, AlertCircle, Info, CheckCircle2, FileText } from "lucide-react";
import { useLanguage } from "@/app/components/LanguageProvider";
import { featureTranslations } from "@/lib/language-preference";

interface Insight {
  title: string;
  finding: string;
  severity: "info" | "attention" | "concern";
  relatedReports: number[];
  recommendation: string;
}

export default function InsightsPage() {
  const language = useLanguage();
  const t = featureTranslations[language];
  const [insights, setInsights] = useState<Insight[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reportCount, setReportCount] = useState(0);

  useEffect(() => {
    async function loadInsights() {
      try {
        setLoading(true);
        setError("");
        const res = await fetch("/api/insights");
        const data = await res.json();
        if (!res.ok || !data.success) {
          throw new Error(data.error || "Failed to load insights.");
        }
        setInsights(data.insights || []);
        setReportCount(data.reportCount || 0);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Something went wrong.");
      } finally {
        setLoading(false);
      }
    }
    loadInsights();
  }, []);

  return (
    <div className="space-y-6 max-w-none mx-auto">
      <div className="cc-feature-intro">
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--cc-text-muted)] hover:text-[var(--cc-primary)] transition mb-2"
        >
          <ArrowLeft size={14} /> {t.back}
        </Link>
        <h1 className="text-2xl font-bold tracking-tight text-[var(--cc-text)] flex items-center gap-2">
          <Lightbulb className="text-[var(--cc-primary)]" size={26} />
          {t.insights}
        </h1>
        <p className="text-sm text-[var(--cc-text-muted)] mt-1">
          {language === "en" ? "Automated longitudinal analysis across your medical record history to prepare you for clinical visits." : t.safety}
        </p>
      </div>

      {loading && (
        <div className="bg-[var(--cc-surface)] border border-[var(--cc-border)] rounded-2xl p-12 text-center text-sm text-[var(--cc-text-muted)]">
          <div className="animate-spin rounded-full h-8 w-8 border-3 border-[var(--cc-primary)] border-t-transparent mx-auto mb-3" />
          {t.loading}
        </div>
      )}

      {!loading && error && (
        <div className="bg-[var(--cc-critical-bg)] border border-red-200 text-[var(--cc-critical)] rounded-2xl p-6 text-sm">
          {error}
        </div>
      )}

      {!loading && !error && insights.length === 0 && (
        <div className="bg-[var(--cc-surface)] border border-dashed border-[var(--cc-border)] rounded-2xl p-12 text-center">
          <Lightbulb size={36} className="text-[var(--cc-text-muted)] mx-auto mb-3" />
          <h3 className="font-semibold text-[var(--cc-text)]">
            {reportCount < 2 ? t.upload : t.noData}
          </h3>
          <p className="text-sm text-[var(--cc-text-muted)] mt-1 max-w-md mx-auto">
            {reportCount < 2
              ? "Cross-report insights synthesize multiple historical reports to highlight changes, recurring patterns, and talking points for your doctor."
              : "All analyzed reports look stable with no conflicting alerts or deteriorating trends identified."}
          </p>
          <Link
            href="/"
            className="inline-block mt-4 bg-[var(--cc-primary)] text-white text-xs font-semibold px-4 py-2.5 rounded-xl hover:bg-[var(--cc-primary-hover)] transition"
          >
            {t.upload}
          </Link>
        </div>
      )}

      {!loading && !error && insights.length > 0 && (
        <div className="space-y-4">
          {insights.map((insight, idx) => {
            const isConcern = insight.severity === "concern";
            const isAttention = insight.severity === "attention";

            return (
              <div
                key={idx}
                className={`bg-[var(--cc-surface)] border rounded-2xl p-5 shadow-sm transition ${
                  isConcern
                    ? "border-red-200 bg-red-50/20"
                    : isAttention
                    ? "border-amber-200 bg-amber-50/20"
                    : "border-[var(--cc-border)]"
                }`}
              >
                <div className="flex items-start gap-3.5">
                  <div
                    className={`h-9 w-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                      isConcern
                        ? "bg-red-100 text-red-700"
                        : isAttention
                        ? "bg-amber-100 text-amber-700"
                        : "bg-[var(--cc-primary-soft)] text-[var(--cc-primary)]"
                    }`}
                  >
                    {isConcern ? (
                      <AlertCircle size={20} />
                    ) : isAttention ? (
                      <Info size={20} />
                    ) : (
                      <CheckCircle2 size={20} />
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-semibold text-sm text-[var(--cc-text)]">{insight.title}</h3>
                      <span
                        className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                          isConcern
                            ? "bg-red-100 text-red-700"
                            : isAttention
                            ? "bg-amber-100 text-amber-700"
                            : "bg-blue-100 text-blue-700"
                        }`}
                      >
                        {insight.severity}
                      </span>
                    </div>

                    <p className="text-xs text-[var(--cc-text)] mt-2 leading-relaxed">
                      {insight.finding}
                    </p>

                    <div className="mt-3 p-3 bg-[var(--cc-bg-secondary)] rounded-xl border border-[var(--cc-border)]">
                      <p className="text-[11px] font-semibold text-[var(--cc-primary)] uppercase tracking-wider">
                        {language === "en" ? "Doctor Discussion Point" : t.safety}
                      </p>
                      <p className="text-xs text-[var(--cc-text)] mt-1">
                        {insight.recommendation}
                      </p>
                    </div>

                    {insight.relatedReports?.length > 0 && (
                      <div className="flex items-center gap-2 mt-3 text-xs text-[var(--cc-text-muted)]">
                        <FileText size={13} />
                        <span>{t.reports}:</span>
                        {insight.relatedReports.map((rId) => (
                          <Link
                            key={rId}
                            href={`/dashboard/reports/${rId}`}
                            className="text-[var(--cc-primary)] font-semibold hover:underline"
                          >
                            Report #{rId}
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}

          <div className="mt-6 bg-[var(--cc-primary-soft)] border border-[var(--cc-border)] rounded-xl p-4 text-xs text-[var(--cc-text)]">
          <strong>{t.safety}:</strong> Cross-report synthesis provides proactive conversation starters
            for your next appointment. These findings are AI-generated assistive summaries and do not replace professional
            clinical evaluation or medical diagnosis.
          </div>
        </div>
      )}
    </div>
  );
}
