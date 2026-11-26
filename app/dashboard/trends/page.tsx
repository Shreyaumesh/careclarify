"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ScatterChart,
  Scatter,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { TrendingUp, ArrowLeft, Activity, Info } from "lucide-react";
import { useLanguage } from "@/app/components/LanguageProvider";
import { featureTranslations } from "@/lib/language-preference";

interface DataPoint {
  date: string;
  value: number;
  rawValue: string;
  status: string;
  documentId: number;
  documentTitle: string;
}

interface TestTrend {
  testName: string;
  unit: string;
  dataPoints: DataPoint[];
}

interface ReportOption { id: number; title: string; createdAt: string; }
interface ComparisonRow { measurement: string; unit: string; state: string; earlier: string | null; later: string | null; difference: number | null; earlierReferenceRange?: string | null; laterReferenceRange?: string | null; note: string; }
interface ComparisonResult { earlier: { id: number; title: string; date: string }; later: { id: number; title: string; date: string }; rows: ComparisonRow[]; referenceRange: string; }

export default function TrendsPage() {
  const language = useLanguage();
  const t = featureTranslations[language];
  const [trends, setTrends] = useState<TestTrend[]>([]);
  const [selectedTestIndex, setSelectedTestIndex] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reports, setReports] = useState<ReportOption[]>([]);
  const [earlierId, setEarlierId] = useState("");
  const [laterId, setLaterId] = useState("");
  const [comparison, setComparison] = useState<ComparisonResult | null>(null);
  const [comparisonError, setComparisonError] = useState("");
  const [comparisonLoading, setComparisonLoading] = useState(false);

  useEffect(() => {
    async function loadTrends() {
      try {
        setLoading(true);
        setError("");
        const res = await fetch("/api/trends");
        const data = await res.json();
        if (!res.ok || !data.success) {
          throw new Error(data.error || "Failed to load trends.");
        }
        setTrends(data.tests || []);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Something went wrong.");
      } finally {
        setLoading(false);
      }
    }
    loadTrends();
  }, []);

  useEffect(() => {
    fetch("/api/documents", { cache: "no-store" })
      .then((response) => response.json().then((data) => ({ response, data })))
      .then(({ response, data }) => { if (response.ok && data.success) setReports(data.documents || []); })
      .catch(() => undefined);
  }, []);

  async function compareReports() {
    setComparisonError(""); setComparison(null);
    if (!earlierId || !laterId || earlierId === laterId) { setComparisonError("Choose two different reports to compare."); return; }
    setComparisonLoading(true);
    try {
      const response = await fetch("/api/report-comparison", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ earlierId: Number(earlierId), laterId: Number(laterId) }) });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.error || "Unable to compare reports.");
      setComparison(result);
    } catch (reason) { setComparisonError(reason instanceof Error ? reason.message : "Unable to compare reports."); }
    finally { setComparisonLoading(false); }
  }


  const activeTest = trends[selectedTestIndex] || null;

  // Every point keeps its source document identity. Never collapse readings just
  // because their upload date or numerical value happens to match.
  const chartPoints = activeTest
    ? activeTest.dataPoints.map((reading) => ({
        key: `document-${reading.documentId}`,
        dateLabel: new Date(reading.date).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "2-digit" }),
        value: reading.value,
        rawValue: reading.rawValue,
        status: reading.status,
        documentId: reading.documentId,
        documentTitle: reading.documentTitle,
      }))
    : [];


  return (
    <div className="space-y-6 max-w-none mx-auto">
      <div className="cc-feature-intro flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--cc-text-muted)] hover:text-[var(--cc-primary)] transition mb-2"
          >
            <ArrowLeft size={14} /> {t.back}
          </Link>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--cc-text)] flex items-center gap-2">
            <TrendingUp className="text-[var(--cc-primary)]" size={26} />
            {t.trends}
          </h1>
          <p className="text-sm text-[var(--cc-text-muted)] mt-1">
            Explore measurements grouped by document upload date. Examination dates may differ.
          </p>
        </div>
      </div>

      <section className="border border-[var(--cc-border)] bg-[var(--cc-surface)] p-5 sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--cc-border)] pb-4">
          <div><p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--cc-amber)]">{t.compare}</p><h2 className="mt-1 text-lg font-bold text-[var(--cc-text)]">{t.compare} {t.reports.toLowerCase()}</h2><p className="mt-1 text-xs text-[var(--cc-text-muted)]">Only matching numerical measurements with the same unit are calculated.</p></div>
          <button onClick={compareReports} disabled={comparisonLoading || reports.length < 2} className="bg-[var(--cc-primary)] px-4 py-2.5 text-xs font-bold text-[var(--cc-text)] hover:bg-[var(--cc-primary-hover)] disabled:opacity-50">{comparisonLoading ? t.loading : t.compare}</button>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="grid gap-1 text-xs font-semibold text-[var(--cc-text-muted)]">{t.earlier}<select value={earlierId} onChange={(event) => setEarlierId(event.target.value)} className="border border-[var(--cc-border)] bg-[var(--cc-bg-secondary)] px-3 py-2.5 text-xs text-[var(--cc-text)] outline-none"><option value="">{t.reports}</option>{reports.map((report) => <option key={report.id} value={report.id}>{new Date(report.createdAt).toLocaleDateString()} — {report.title}</option>)}</select></label>
          <label className="grid gap-1 text-xs font-semibold text-[var(--cc-text-muted)]">{t.later}<select value={laterId} onChange={(event) => setLaterId(event.target.value)} className="border border-[var(--cc-border)] bg-[var(--cc-bg-secondary)] px-3 py-2.5 text-xs text-[var(--cc-text)] outline-none"><option value="">{t.reports}</option>{reports.map((report) => <option key={report.id} value={report.id}>{new Date(report.createdAt).toLocaleDateString()} — {report.title}</option>)}</select></label>
        </div>
        {comparisonError && <p className="mt-3 text-xs text-[var(--cc-critical)]">{comparisonError}</p>}
        {comparison && <div className="mt-5 overflow-x-auto"><div className="mb-3 flex flex-wrap gap-x-5 gap-y-1 text-[11px] text-[var(--cc-text-muted)]"><span><b className="text-[var(--cc-text)]">Earlier:</b> <Link href={`/dashboard/reports/${comparison.earlier.id}`} className="font-semibold text-[var(--cc-primary)] hover:underline">{comparison.earlier.title}</Link> · {comparison.earlier.date}</span><span><b className="text-[var(--cc-text)]">Later:</b> <Link href={`/dashboard/reports/${comparison.later.id}`} className="font-semibold text-[var(--cc-primary)] hover:underline">{comparison.later.title}</Link> · {comparison.later.date}</span></div>{comparison.rows.length ? <table className="w-full min-w-[680px] text-left text-xs"><thead className="border-y border-[var(--cc-border)] text-[var(--cc-text-muted)]"><tr><th className="py-2 font-semibold">Measurement</th><th className="py-2 font-semibold">Earlier</th><th className="py-2 font-semibold">Later</th><th className="py-2 font-semibold">Difference</th><th className="py-2 font-semibold">Context</th></tr></thead><tbody>{comparison.rows.map((row) => <tr key={`${row.measurement}-${row.unit}`} className="border-b border-[var(--cc-border)] align-top"><td className="py-3 font-semibold text-[var(--cc-text)]">{row.measurement}<span className="ml-1 text-[var(--cc-text-muted)]">{row.unit}</span></td><td className="py-3 text-[var(--cc-text)]">{row.earlier || "—"}</td><td className="py-3 text-[var(--cc-text)]">{row.later || "—"}</td><td className="py-3 font-bold text-[var(--cc-amber)]">{row.state === "comparable" && row.difference !== null ? `${row.difference > 0 ? "+" : ""}${row.difference} ${row.unit}` : "Not calculated"}</td><td className="max-w-sm py-3 text-[var(--cc-text-muted)]">{row.note}</td></tr>)}</tbody></table> : <p className="py-5 text-xs text-[var(--cc-text-muted)]">No compatible numerical measurements were found in these reports.</p>}<p className="mt-3 text-[10px] text-[var(--cc-text-muted)]">{comparison.referenceRange}</p></div>}
      </section>

      {loading && (
        <div className="bg-[var(--cc-surface)] border border-[var(--cc-border)] rounded-2xl p-12 text-center text-sm text-[var(--cc-text-muted)]">
          <div className="animate-spin rounded-full h-8 w-8 border-3 border-[var(--cc-primary)] border-t-transparent mx-auto mb-3" />
          Aggregating laboratory metrics from your reports...
        </div>
      )}

      {!loading && error && (
        <div className="bg-[var(--cc-critical-bg)] border border-red-200 text-[var(--cc-critical)] rounded-2xl p-6 text-sm">
          {error}
        </div>
      )}

      {!loading && !error && trends.length === 0 && (
        <div className="bg-[var(--cc-surface)] border border-dashed border-[var(--cc-border)] rounded-2xl p-12 text-center">
          <Activity size={36} className="text-[var(--cc-text-muted)] mx-auto mb-3" />
          <h3 className="font-semibold text-[var(--cc-text)]">No laboratory metrics detected yet</h3>
          <p className="text-sm text-[var(--cc-text-muted)] mt-1 max-w-md mx-auto">
            Upload and analyze medical reports containing blood tests or other lab results to view automated trend charts.
          </p>
          <Link
            href="/"
            className="inline-block mt-4 bg-[var(--cc-primary)] text-white text-xs font-semibold px-4 py-2.5 rounded-xl hover:bg-[var(--cc-primary-hover)] transition"
          >
            Upload a Medical Report
          </Link>
        </div>
      )}

      {!loading && !error && trends.length > 0 && activeTest && (
        <div className="space-y-6">
          {/* Test Selector Tabs */}
          <div className="bg-[var(--cc-surface)] border border-[var(--cc-border)] rounded-2xl p-4">
            <p className="text-xs font-semibold text-[var(--cc-text-muted)] uppercase tracking-wider mb-3">
              Available Tests ({trends.length})
            </p>
            <div className="flex flex-wrap gap-2">
              {trends.map((t, idx) => (
                <button
                  key={`${t.testName}-${idx}`}
                  onClick={() => setSelectedTestIndex(idx)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-medium transition flex items-center gap-1.5 ${
                    selectedTestIndex === idx
                      ? "bg-[var(--cc-primary)] text-white shadow-sm"
                      : "bg-[var(--cc-bg-secondary)] text-[var(--cc-text)] hover:bg-[var(--cc-primary-soft)]"
                  }`}
                >
                  <span>{t.testName}</span>
                  <span
                    className={`text-[10px] px-1.5 py-0.5 rounded-full ${
                      selectedTestIndex === idx
                        ? "bg-white/20 text-white"
                        : "bg-black/5 text-[var(--cc-text-muted)]"
                    }`}
                  >
                    {t.dataPoints.length}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Active Chart Card */}
          <div className="bg-[var(--cc-surface)] border border-[var(--cc-border)] rounded-2xl p-6 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-4 mb-6 pb-4 border-b border-[var(--cc-border)]">
              <div>
                <h2 className="text-xl font-bold text-[var(--cc-text)]">{activeTest.testName}</h2>
                <p className="text-xs text-[var(--cc-text-muted)] mt-0.5">
                  Measured in {activeTest.unit || "standard units"} across {activeTest.dataPoints.length} test reading(s)
                </p>
              </div>

              {activeTest.dataPoints.length === 1 && (
                <div className="flex items-center gap-1.5 text-xs bg-[var(--cc-warning-bg)] text-[var(--cc-warning)] px-3 py-1.5 rounded-full font-medium">
                  <Info size={14} />
                  <span>Single report reading. Upload future reports to view trend progression.</span>
                </div>
              )}
            </div>

            {/* Same-day readings are grouped; no false chronological line */}
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ScatterChart
                  data={chartPoints}
                  margin={{ top: 10, right: 20, left: -10, bottom: 0 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="#e2e8e4"
                    vertical={false}
                  />
                  <XAxis
                    type="category"
                    dataKey="dateLabel"
                    name="Upload date"
                    stroke="#5c6e66"
                    fontSize={11}
                    tickLine={false}
                    axisLine={{ stroke: "#e2e8e4" }}
                  />
                  <YAxis
                    type="number"
                    dataKey="value"
                    name={activeTest.testName}
                    stroke="#5c6e66"
                    fontSize={11}
                    tickLine={false}
                    axisLine={{ stroke: "#e2e8e4" }}
                    domain={["auto", "auto"]}
                  />
                  <Tooltip
                    cursor={{ strokeDasharray: "3 3" }}
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null;
                      const point = payload[0].payload as {
                        dateLabel: string;
                        value: number;
                        rawValue: string;
                        documentId: number;
                        documentTitle: string;
                      };

                      return (
                        <div className="max-w-xs rounded-xl border border-[var(--cc-border)] bg-[var(--cc-surface)] p-3 text-xs shadow-lg">
                          <p className="font-semibold text-[var(--cc-text)]">
                            {t.uploaded} {point.dateLabel}
                          </p>
                          <p className="mt-1 text-base font-bold text-[var(--cc-primary)]">
                            {point.rawValue}
                          </p>
                          <p className="mt-1 text-[var(--cc-text-muted)]">
                            {t.report}: {point.documentTitle} #{point.documentId}
                          </p>
                        </div>
                      );
                    }}
                  />
                  <Scatter
                    name={activeTest.testName}
                    data={chartPoints}
                    dataKey="value"
                    fill="var(--cc-primary)"
                    shape="circle"
                  />
                </ScatterChart>
              </ResponsiveContainer>
            </div>

            {/* Readout Table */}
            <div className="mt-8 pt-6 border-t border-[var(--cc-border)]">
              <h3 className="text-xs font-semibold text-[var(--cc-text-muted)] uppercase tracking-wider mb-3">
                Historical Readings Breakdown
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[var(--cc-border)] text-[var(--cc-text-muted)]">
                      <th className="py-2.5 font-semibold">Date</th>
                      <th className="py-2.5 font-semibold">Report</th>
                      <th className="py-2.5 font-semibold">Value</th>
                      <th className="py-2.5 font-semibold">Status</th>
                      <th className="py-2.5 font-semibold text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--cc-border)]">
                    {activeTest.dataPoints.map((dp, i) => (
                      <tr key={i} className="hover:bg-[var(--cc-bg-secondary)] transition">
                        <td className="py-3 font-medium text-[var(--cc-text)]">
                          {new Date(dp.date).toLocaleDateString(undefined, {
                            year: "numeric",
                            month: "short",
                            day: "numeric",
                          })}
                        </td>
                        <td className="py-3 text-[var(--cc-text-muted)] truncate max-w-xs">
                          {dp.documentTitle}
                        </td>
                        <td className="py-3 font-bold text-[var(--cc-primary)]">{dp.rawValue}</td>
                        <td className="py-3">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase ${
                              dp.status === "normal"
                                ? "bg-green-100 text-green-700"
                                : dp.status === "critical"
                                ? "bg-red-100 text-red-700"
                                : "bg-amber-100 text-amber-700"
                            }`}
                          >
                            {dp.status}
                          </span>
                        </td>
                        <td className="py-3 text-right">
                          <Link
                            href={`/dashboard/reports/${dp.documentId}`}
                            className="text-[var(--cc-primary)] hover:underline font-semibold"
                          >
                            View Report →
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Clinical Disclaimer */}
          <div className="bg-[var(--cc-primary-soft)] border border-[var(--cc-border)] rounded-xl p-4 text-xs text-[var(--cc-text)] flex items-start gap-2.5">
            <Info size={16} className="text-[var(--cc-primary)] shrink-0 mt-0.5" />
            <p>
              Each point represents one source document. Same-day readings remain separate and linked to their original report; upload dates are not necessarily examination dates. Fluctuations may reflect
              different laboratory references, hydration, or testing methodologies. Always review significant trends
              with your physician before taking medical action.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
