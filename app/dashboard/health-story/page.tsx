"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  CalendarDays,
  FileText,
  HeartPulse,
  Image as ImageIcon,
  Pill,
  RefreshCw,
  TrendingUp,
  AlertCircle,
  Clock,
  Printer,
  Stethoscope,
} from "lucide-react";
import { useLanguage } from "@/app/components/LanguageProvider";
import { featureTranslations } from "@/lib/language-preference";

interface StoryMetric {
  testName: string;
  value: string;
  status: string;
  explanation: string | null;
}

interface StoryDocument {
  id: number;
  title: string;
  date: string;
  documentType: string;
  mimeType: string;
  hasAnalysis: boolean;
  summary: string | null;
  metrics: StoryMetric[];
  prescriptions: unknown;
  safetyAlerts: unknown;
}

interface Comparison {
  testName: string;
  readingCount: number;
  comparisonAvailable: boolean;
  readings: {
    documentId: number;
    documentTitle: string;
    date: string;
    value: string;
    status: string;
  }[];
}

interface StoryData {
  timeline: StoryDocument[];
  imagingHistory: {
    documentId: number;
    title: string;
    date: string;
    examinationType: string | null;
    summary: string | null;
    observations: {
      name: string | undefined;
      finding: string | undefined;
      status: string | undefined;
      explanation: string | null;
      sourceReference: {
        pageNumber?: number | null;
        evidence?: string;
      } | null;
    }[];
  }[];
  comparisons: Comparison[];
  totals: {
    documents: number;
    analyzedDocuments: number;
    metricTypes: number;
    xrayDocuments: number;
    imagingObservations: number;
  };
}

interface VisitPreparation {
  specialty: string | null;
  concern: string | null;
  overview: { reportCount: number; reports: Array<{ id: number; title: string; date: string; type: string; analyzed: boolean }>; measurementCount: number };
  measurements: Array<{ name: string; value: string; unit: string; date: string; documentId: number; documentTitle: string }>;
  changes: Array<{ measurement: string; unit: string; earlier: { value: string; documentTitle: string }; later: { value: string; documentTitle: string }; note: string }>;
  alerts: Array<{ message?: string; alertType?: string; documentId: number; documentTitle: string }>;
  questions: string[];
  missingInformation: string[];
  limitations: string;
}

function documentIcon(type: string) {
  const value = type.toLowerCase();

  if (value.includes("xray") || value.includes("x-ray")) {
    return ImageIcon;
  }

  if (value.includes("prescription")) return Pill;

  return FileText;
}

function formatDate(date: string) {
  return new Date(date).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export default function HealthStoryPage() {
  const language = useLanguage();
  const t = featureTranslations[language];
  const [data, setData] = useState<StoryData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedMetric, setSelectedMetric] = useState("");
  const [selectedReports, setSelectedReports] = useState<number[]>([]);
  const [specialty, setSpecialty] = useState("");
  const [concern, setConcern] = useState("");
  const [visitPreparation, setVisitPreparation] = useState<VisitPreparation | null>(null);
  const [visitLoading, setVisitLoading] = useState(false);
  const [visitError, setVisitError] = useState("");
  const [timelineSearch, setTimelineSearch] = useState("");
  const [timelineType, setTimelineType] = useState("all");

  async function loadStory() {
    try {
      setLoading(true);
      setError("");

      const response = await fetch("/api/health-story", {
        cache: "no-store",
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.error || "Unable to load Health Story.");
      }

      setData(result);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const loadInitialStory = async () => {
      await loadStory();
    };
    void loadInitialStory();
  }, []);

  const activeMetric = useMemo(
    () => data?.comparisons.find(
      (metric) => metric.testName === selectedMetric
    ) || data?.comparisons[0] || null,
    [data, selectedMetric]
  );
  const filteredTimeline = useMemo(() => (data?.timeline || []).filter((item) => {
    const query = timelineSearch.trim().toLowerCase();
    return (!query || `${item.title} ${item.documentType}`.toLowerCase().includes(query)) && (timelineType === "all" || item.documentType === timelineType);
  }), [data, timelineSearch, timelineType]);
  const timelineTypes = useMemo(() => [...new Set((data?.timeline || []).map((item) => item.documentType))], [data]);

  async function generateVisitPreparation() {
    setVisitError(""); setVisitLoading(true);
    try {
      const response = await fetch("/api/visit-preparation", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ documentIds: selectedReports, specialty, concern }) });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.error || "Unable to prepare this visit summary.");
      setVisitPreparation(result);
    } catch (reason) { setVisitError(reason instanceof Error ? reason.message : "Unable to prepare this visit summary."); }
    finally { setVisitLoading(false); }
  }

  function toggleReport(id: number) { setSelectedReports((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]); }

  if (loading) {
    return (
      <div className="rounded-2xl border border-[var(--cc-border)] bg-[var(--cc-surface)] p-16 text-center">
        <div className="mx-auto mb-4 h-9 w-9 animate-spin rounded-full border-4 border-[var(--cc-primary)] border-t-transparent" />
        <p className="text-sm font-medium text-[var(--cc-text)]">
          Connecting your medical history...
        </p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-red-200 bg-[var(--cc-critical-bg)] p-8 text-center">
        <AlertCircle className="mx-auto mb-3 text-red-600" size={30} />
        <p className="text-sm text-[var(--cc-critical)]">{error}</p>
        <button
          onClick={loadStory}
          className="mt-4 rounded-xl bg-[var(--cc-primary)] px-5 py-2.5 text-sm font-semibold text-white"
        >
          Try again
        </button>
      </div>
    );
  }

  if (!data) return null;

  const stats = [
    {
      label: t.reports,
      value: data.totals.documents,
      icon: FileText,
    },
    {
      label: language === "en" ? "Analysed records" : t.saved,
      value: data.totals.analyzedDocuments,
      icon: Activity,
    },
    {
      label: language === "en" ? "Metric types" : t.value,
      value: data.totals.metricTypes,
      icon: TrendingUp,
    },
    {
      label: t.xray,
      value: data.totals.xrayDocuments,
      icon: ImageIcon,
    },
  ];

  return (
    <div className="health-story-page w-full max-w-none space-y-8 pb-12">
      <section className="relative overflow-hidden rounded-3xl bg-[var(--cc-primary)] p-7 text-white shadow-sm sm:p-10">
        <div className="relative z-10 max-w-3xl">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1.5 text-xs font-semibold">
            <HeartPulse size={15} />
            {t.healthStory}
          </div>

          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
            {t.healthStory}
          </h1>

          <p className="mt-3 max-w-xl text-sm leading-relaxed text-white/85 sm:text-base">
            Your medical records, connected in one place.
            Explore your uploaded reports, historical measurements
            and examination history.
          </p>

          <Link
            href="/"
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-bold text-[var(--cc-primary)] transition hover:bg-white/90"
          >
            {t.upload}
            <ArrowRight size={16} />
          </Link>
        </div>

        <HeartPulse
          className="absolute -bottom-10 -right-5 hidden text-white/10 sm:block"
          size={150}
          strokeWidth={1}
        />
      </section>

      <section className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        {stats.map((stat) => {
          const Icon = stat.icon;

          return (
            <article
              key={stat.label}
              className="rounded-2xl border border-[var(--cc-border)] bg-[var(--cc-surface)] p-5 shadow-sm"
            >
              <div className="flex items-center justify-between">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--cc-primary-soft)] text-[var(--cc-primary)]">
                  <Icon size={20} />
                </span>
              </div>

              <p className="mt-4 text-3xl font-bold tabular-nums text-[var(--cc-text)]">
                {stat.value}
              </p>
              <p className="mt-1 text-xs font-medium text-[var(--cc-text-muted)]">
                {stat.label}
              </p>
            </article>
          );
        })}
      </section>

      <details className="health-story-accordion">
  <summary>
    <span>
      <strong>Doctor Visit Copilot</strong>
      <small>Prepare questions and an appointment summary from your records</small>
    </span>
    <span className="accordion-indicator">＋</span>
  </summary>
<section className="border border-[var(--cc-border)] bg-[var(--cc-surface)] p-5 sm:p-6 no-print">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--cc-border)] pb-4"><div><p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--cc-amber)]">Doctor Visit Copilot</p><h2 className="mt-1 flex items-center gap-2 text-lg font-bold text-[var(--cc-text)]"><Stethoscope size={19} /> Prepare from your records</h2><p className="mt-1 max-w-2xl text-xs text-[var(--cc-text-muted)]">Choose only the reports you want to discuss, or leave all unchecked to prepare from all accessible reports.</p></div>{visitPreparation && <button onClick={() => window.print()} className="inline-flex items-center gap-1.5 border border-[var(--cc-border)] px-3 py-2 text-xs font-bold text-[var(--cc-text)] hover:bg-[var(--cc-bg-secondary)]"><Printer size={14} /> Print summary</button>}</div>
        <div className="mt-4 grid gap-3 md:grid-cols-2"><label className="grid gap-1 text-xs font-semibold text-[var(--cc-text-muted)]">Appointment specialty <input value={specialty} onChange={(event) => setSpecialty(event.target.value)} maxLength={100} placeholder="Optional, e.g. endocrinology" className="border border-[var(--cc-border)] bg-[var(--cc-bg-secondary)] px-3 py-2.5 text-xs text-[var(--cc-text)] outline-none" /></label><label className="grid gap-1 text-xs font-semibold text-[var(--cc-text-muted)]">Question or concern <input value={concern} onChange={(event) => setConcern(event.target.value)} maxLength={500} placeholder="Optional" className="border border-[var(--cc-border)] bg-[var(--cc-bg-secondary)] px-3 py-2.5 text-xs text-[var(--cc-text)] outline-none" /></label></div>
        {data.timeline.length > 0 && <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{data.timeline.map((report) => <label key={report.id} className="flex cursor-pointer gap-2 border border-[var(--cc-border)] bg-[var(--cc-bg-secondary)] p-2.5 text-xs text-[var(--cc-text)]"><input type="checkbox" checked={selectedReports.includes(report.id)} onChange={() => toggleReport(report.id)} className="mt-0.5 accent-[var(--cc-primary)]" /><span><b className="block truncate">{report.title}</b><span className="text-[10px] text-[var(--cc-text-muted)]">{formatDate(report.date)} · {report.hasAnalysis ? "analysed" : "not analysed"}</span></span></label>)}</div>}
        <div className="mt-4 flex flex-wrap items-center gap-3"><button onClick={generateVisitPreparation} disabled={visitLoading || data.timeline.length === 0} className="bg-[var(--cc-primary)] px-4 py-2.5 text-xs font-bold text-[var(--cc-text)] hover:bg-[var(--cc-primary-hover)] disabled:opacity-50">{visitLoading ? "Preparing…" : "Create appointment summary"}</button>{visitError && <span className="text-xs text-[var(--cc-critical)]">{visitError}</span>}</div>
      </section>
</details>

      {visitPreparation && <section className="visit-print-summary print-summary border border-[var(--cc-border)] bg-[var(--cc-surface)] p-5 sm:p-6"><div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--cc-border)] pb-4"><div><p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--cc-amber)]">Appointment preparation · generated from selected records</p><h2 className="mt-1 text-xl font-bold text-[var(--cc-text)]">Doctor visit summary</h2>{visitPreparation.specialty && <p className="mt-1 text-xs text-[var(--cc-text-muted)]">Specialty: {visitPreparation.specialty}</p>}{visitPreparation.concern && <p className="mt-1 text-xs text-[var(--cc-text-muted)]">Your concern: {visitPreparation.concern}</p>}</div><span className="text-xs text-[var(--cc-text-muted)]">{visitPreparation.overview.reportCount} report(s) · {visitPreparation.overview.measurementCount} recorded measurement(s)</span></div>
        <div className="mt-5 grid gap-5 lg:grid-cols-2"><div><h3 className="text-sm font-bold text-[var(--cc-text)]">Important recorded measurements</h3><div className="mt-2 space-y-2">{visitPreparation.measurements.length ? visitPreparation.measurements.map((metric, index) => <Link key={`${metric.documentId}-${metric.name}-${index}`} href={`/dashboard/reports/${metric.documentId}`} className="block border-b border-[var(--cc-border)] py-2 text-xs hover:bg-[var(--cc-bg-secondary)]"><b>{metric.name}: {metric.value}</b> <span className="text-[var(--cc-text-muted)]">· {metric.date} · {metric.documentTitle}</span></Link>) : <p className="text-xs text-[var(--cc-text-muted)]">No numerical measurements were extracted from the selected reports.</p>}</div></div><div><h3 className="text-sm font-bold text-[var(--cc-text)]">Questions to discuss</h3>{visitPreparation.questions.length ? <ol className="mt-2 list-decimal space-y-2 pl-4 text-xs text-[var(--cc-text)]">{visitPreparation.questions.map((question) => <li key={question}>{question}</li>)}</ol> : <p className="mt-2 text-xs text-[var(--cc-text-muted)]">No report-specific questions were saved. You may ask how the documented measurements relate to your clinical context.</p>}<h3 className="mt-5 text-sm font-bold text-[var(--cc-text)]">Missing information</h3><ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-[var(--cc-text-muted)]">{visitPreparation.missingInformation.map((item) => <li key={item}>{item}</li>)}</ul></div></div>
        {visitPreparation.changes.length > 0 && <div className="mt-5 border-t border-[var(--cc-border)] pt-4"><h3 className="text-sm font-bold text-[var(--cc-text)]">Recorded changes across selected reports</h3>{visitPreparation.changes.map((change) => <p key={`${change.measurement}-${change.unit}`} className="mt-2 text-xs text-[var(--cc-text-muted)]"><b className="text-[var(--cc-text)]">{change.measurement}</b>: {change.earlier.value} → {change.later.value} {change.unit}. {change.note}</p>)}</div>}
        {visitPreparation.alerts.length > 0 && <div className="mt-5 border-t border-[var(--cc-border)] pt-4"><h3 className="text-sm font-bold text-[var(--cc-text)]">Recorded observations and alerts</h3>{visitPreparation.alerts.map((alert, index) => <Link key={`${alert.documentId}-${index}`} href={`/dashboard/reports/${alert.documentId}`} className="mt-2 block text-xs text-[var(--cc-text-muted)] hover:text-[var(--cc-primary)]">{alert.message} · {alert.documentTitle}</Link>)}</div>}
        <p className="mt-5 border-t border-[var(--cc-border)] pt-4 text-[10px] text-[var(--cc-text-muted)]">{visitPreparation.limitations}</p>
      </section>}

      <details className="health-story-accordion">
  <summary>
    <span>
      <strong>Medical Journey & Health Metrics</strong>
      <small>Explore your report timeline and historical measurements</small>
    </span>
    <span className="accordion-indicator">＋</span>
  </summary>
<section className="grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
        <article className="rounded-2xl border border-[var(--cc-border)] bg-[var(--cc-surface)] p-6 shadow-sm">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-[var(--cc-text)]">
                Medical Journey
              </h2>
              <p className="mt-1 text-xs text-[var(--cc-text-muted)]">
                Your saved documents, newest first
              </p>
            </div>

            <button
              onClick={loadStory}
              className="rounded-lg p-2 text-[var(--cc-text-muted)] hover:bg-[var(--cc-bg)]"
              title="Refresh history"
            >
              <RefreshCw size={17} />
            </button>
          </div>

          {data.timeline.length === 0 ? (
            <div className="py-16 text-center">
              <FileText
                className="mx-auto mb-3 text-[var(--cc-text-muted)]"
                size={36}
              />
              <h3 className="font-semibold text-[var(--cc-text)]">
                Your health journey starts here
              </h3>
              <p className="mx-auto mt-2 max-w-sm text-sm text-[var(--cc-text-muted)]">
                Upload your first medical report, prescription or X-ray
                to start building your personal health timeline.
              </p>
              <Link
                href="/"
                className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[var(--cc-primary)] px-4 py-2.5 text-sm font-semibold text-white"
              >
                Upload first document
                <ArrowRight size={15} />
              </Link>
            </div>
          ) : (
            <><div className="mt-5 flex flex-wrap gap-2"><input value={timelineSearch} onChange={(event) => setTimelineSearch(event.target.value)} placeholder="Search saved reports" className="min-w-48 flex-1 border border-[var(--cc-border)] bg-[var(--cc-bg-secondary)] px-3 py-2 text-xs text-[var(--cc-text)] outline-none" /><select value={timelineType} onChange={(event) => setTimelineType(event.target.value)} className="border border-[var(--cc-border)] bg-[var(--cc-bg-secondary)] px-3 py-2 text-xs text-[var(--cc-text)]"><option value="all">All categories</option>{timelineTypes.map((type) => <option key={type} value={type}>{type.replace(/_/g, " ")}</option>)}</select></div>{filteredTimeline.length === 0 ? <p className="py-8 text-center text-xs text-[var(--cc-text-muted)]">No saved reports match these filters.</p> : <div className="mt-7 space-y-0">
              {filteredTimeline.map((item, index) => {
                const Icon = documentIcon(item.documentType);

                return (
                  <div key={item.id} className="relative flex gap-4 pb-7 last:pb-0">
                    {index !== filteredTimeline.length - 1 && (
                      <div className="absolute bottom-0 left-5 top-11 w-px bg-[var(--cc-border)]" />
                    )}

                    <div className="relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--cc-border)] bg-[var(--cc-primary-soft)] text-[var(--cc-primary)]">
                      <Icon size={19} />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-sm font-semibold text-[var(--cc-text)]">
                          {item.title}
                        </h3>
                        <span className="inline-flex items-center gap-1 text-[11px] text-[var(--cc-text-muted)]">
                          <CalendarDays size={12} />
                          {formatDate(item.date)}
                        </span>
                      </div>

                      <p className="mt-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--cc-primary)]">
                        {item.documentType.replace(/_/g, " ")}
                        {item.hasAnalysis ? " · Analysed" : " · Not analysed"}
                      </p>

                      {item.summary && (
                        <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-[var(--cc-text-muted)]">
                          {item.summary}
                        </p>
                      )}

                      {item.metrics.length > 0 && (
                        <p className="mt-2 text-xs text-[var(--cc-text-muted)]">
                          {item.metrics.length} extracted measurement(s)
                        </p>
                      )}

                      <Link
                        href={`/dashboard/reports/${item.id}`}
                        className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-[var(--cc-primary)] hover:underline"
                      >
                        View document
                        <ArrowRight size={13} />
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>}</>
          )}
        </article>

        <article className="rounded-2xl border border-[var(--cc-border)] bg-[var(--cc-surface)] p-6 shadow-sm">
          <div>
            <h2 className="text-lg font-bold text-[var(--cc-text)]">
              Health Metric History
            </h2>
            <p className="mt-1 text-xs text-[var(--cc-text-muted)]">
              Measurements extracted from your reports
            </p>
          </div>

          {data.comparisons.length === 0 ? (
            <div className="py-16 text-center">
              <TrendingUp
                className="mx-auto mb-3 text-[var(--cc-text-muted)]"
                size={34}
              />
              <p className="text-sm font-medium text-[var(--cc-text)]">
                No extracted measurements yet
              </p>
              <p className="mt-2 text-xs text-[var(--cc-text-muted)]">
                Upload and analyse a report containing laboratory
                measurements to see its history here.
              </p>
            </div>
          ) : (
            <>
              <div className="mt-5 flex flex-wrap gap-2">
                {data.comparisons.map((metric, index) => (
                  <button
                    key={`${metric.testName}-${index}`}
                    onClick={() => setSelectedMetric(metric.testName)}
                    className={`rounded-xl px-3 py-2 text-xs font-semibold transition ${
                      (activeMetric?.testName === metric.testName)
                        ? "bg-[var(--cc-primary)] text-white"
                        : "bg-[var(--cc-bg)] text-[var(--cc-text)] hover:bg-[var(--cc-primary-soft)]"
                    }`}
                  >
                    {metric.testName}
                  </button>
                ))}
              </div>

              {activeMetric && (
                <div className="mt-6">
                  <div className="rounded-xl bg-[var(--cc-bg)] p-4">
                    <p className="text-sm font-bold text-[var(--cc-text)]">
                      {activeMetric.testName}
                    </p>
                    <p className="mt-1 text-xs text-[var(--cc-text-muted)]">
                      {activeMetric.readingCount} recorded reading(s)
                    </p>
                    {activeMetric.readingCount < 2 && (
                      <p className="mt-3 text-xs leading-relaxed text-[var(--cc-text-muted)]">
                        Only one reading is available. Upload another
                        report with the same measurement to enable comparison.
                      </p>
                    )}
                  </div>

                  <div className="mt-4 space-y-3">
                    {activeMetric.readings.map((reading, index) => (
                      <div
                        key={`${reading.documentId}-${index}`}
                        className="flex items-start justify-between gap-3 border-b border-[var(--cc-border)] pb-3 last:border-0"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-[var(--cc-text)]">
                            {reading.value}
                          </p>
                          <p className="mt-1 truncate text-[11px] text-[var(--cc-text-muted)]">
                            {reading.documentTitle}
                          </p>
                          <p className="mt-1 text-[10px] text-[var(--cc-text-muted)]">
                            {formatDate(reading.date)}
                          </p>
                        </div>
                        <Link
                          href={`/dashboard/reports/${reading.documentId}`}
                          className="shrink-0 text-xs font-semibold text-[var(--cc-primary)] hover:underline"
                        >
                          Source
                        </Link>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </article>
      </section>
</details>

      <details className="health-story-accordion">
  <summary>
    <span>
      <strong>Imaging History</strong>
      <small>View saved X-ray examinations and recorded observations</small>
    </span>
    <span className="accordion-indicator">＋</span>
  </summary>
<section className="rounded-2xl border border-[var(--cc-border)] bg-[var(--cc-surface)] p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-bold text-[var(--cc-text)]">
              <ImageIcon size={20} className="text-[var(--cc-primary)]" />
              Imaging History
            </h2>
            <p className="mt-1 text-xs text-[var(--cc-text-muted)]">
              X-ray examinations and their recorded observations
            </p>
          </div>
          <span className="rounded-full bg-[var(--cc-primary-soft)] px-3 py-1.5 text-xs font-semibold text-[var(--cc-primary)]">
            {data.imagingHistory.length} examination(s)
          </span>
        </div>

        {data.imagingHistory.length === 0 ? (
          <div className="py-10 text-center">
            <ImageIcon className="mx-auto mb-3 text-[var(--cc-text-muted)]" size={32} />
            <p className="text-sm font-medium text-[var(--cc-text)]">
              No imaging records yet
            </p>
            <p className="mt-1 text-xs text-[var(--cc-text-muted)]">
              Your uploaded X-ray examinations will appear here.
            </p>
          </div>
        ) : (
          <div className="mt-5 grid gap-4 lg:grid-cols-2">
            {data.imagingHistory.map((exam) => (
              <article
                key={exam.documentId}
                className="rounded-xl border border-[var(--cc-border)] bg-[var(--cc-bg)] p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-start gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--cc-primary-soft)] text-[var(--cc-primary)]">
                      <ImageIcon size={19} />
                    </span>
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold text-[var(--cc-text)]">
                        {exam.title}
                      </h3>
                      <p className="mt-1 text-[11px] text-[var(--cc-text-muted)]">
                        {exam.examinationType || "X-ray examination"} · Uploaded {formatDate(exam.date)}
                      </p>
                    </div>
                  </div>
                </div>

                {exam.summary && (
                  <p className="mt-4 text-xs leading-relaxed text-[var(--cc-text-muted)]">
                    {exam.summary}
                  </p>
                )}

                {exam.observations.length > 0 && (
                  <div className="mt-4 space-y-3">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--cc-text-muted)]">
                      Recorded observations
                    </p>
                    {exam.observations.map((observation, index) => (
                      <div
                        key={`${exam.documentId}-${index}`}
                        className="rounded-lg border border-[var(--cc-border)] bg-[var(--cc-surface)] p-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-xs font-semibold text-[var(--cc-text)]">
                            {observation.name || "Observation"}
                          </p>
                          {observation.status && (
                            <span className="rounded-full bg-[var(--cc-primary-soft)] px-2 py-1 text-[10px] font-medium text-[var(--cc-primary)]">
                              {observation.status}
                            </span>
                          )}
                        </div>
                        {observation.finding && (
                          <p className="mt-2 text-xs text-[var(--cc-text)]">
                            {observation.finding}
                          </p>
                        )}
                        {observation.explanation && (
                          <p className="mt-1 text-[11px] leading-relaxed text-[var(--cc-text-muted)]">
                            {observation.explanation}
                          </p>
                        )}
                        {observation.sourceReference?.pageNumber && (
                          <p className="mt-2 text-[10px] text-[var(--cc-text-muted)]">
                            Source: page {observation.sourceReference.pageNumber}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                <Link
                  href={`/dashboard/xray/${exam.documentId}`}
                  className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[var(--cc-primary)] hover:underline"
                >
                  Open X-ray examination
                  <ArrowRight size={13} />
                </Link>
              </article>
            ))}
          </div>
        )}
      </section>
</details>

      <section className="rounded-2xl border border-[var(--cc-border)] bg-[var(--cc-primary-soft)] p-5">
        <div className="flex items-start gap-3">
          <Clock className="mt-0.5 shrink-0 text-[var(--cc-primary)]" size={20} />
          <div>
            <h3 className="text-sm font-bold text-[var(--cc-text)]">
              Understanding your timeline
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-[var(--cc-text-muted)]">
              Dates shown here are document upload dates, not necessarily
              examination dates. Historical readings are linked to their
              original uploaded documents. Changes in measurements should
              be reviewed with a qualified healthcare professional.
              CareClarify does not diagnose medical conditions.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
