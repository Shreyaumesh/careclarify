"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Activity, ArrowRight, CalendarDays, FileText, Lightbulb, MessageCircle, ShieldCheck, Stethoscope, TrendingUp, Upload } from "lucide-react";
import { dashboardTranslations } from "@/lib/language-preference";
import { useLanguage } from "@/app/components/LanguageProvider";

interface Report { id: number; title: string; mimeType: string; createdAt: string; }
interface Reading { documentId: number; documentTitle: string; date: string; value: string; }
interface Comparison { testName: string; unit: string; readings: Reading[]; }
interface TimelineItem { id: number; title: string; date: string; hasAnalysis: boolean; }
interface HealthStory { timeline: TimelineItem[]; comparisons: Comparison[]; totals: { documents: number; analyzedDocuments: number; metricTypes: number }; }

export default function DashboardPage() {
  const language = useLanguage();
  const t = dashboardTranslations[language];
  const [reports, setReports] = useState<Report[]>([]);
  const [story, setStory] = useState<HealthStory | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadDashboard() {
      try {
        const [documentsResponse, storyResponse] = await Promise.all([fetch("/api/documents", { cache: "no-store" }), fetch("/api/health-story", { cache: "no-store" })]);
        const documents = await documentsResponse.json();
        const healthStory = await storyResponse.json();
        if (!documentsResponse.ok || !documents.success) throw new Error(documents.error || "Unable to load your reports.");
        setReports(documents.documents || []);
        if (storyResponse.ok && healthStory.success) setStory(healthStory);
      } catch (reason) { setError(reason instanceof Error ? reason.message : "Unable to load your dashboard."); }
      finally { setLoading(false); }
    }
    void loadDashboard();
  }, []);

  const locale = ({ en: "en-IN", kn: "kn-IN", hi: "hi-IN", ta: "ta-IN", te: "te-IN" } as const)[language];
  const date = (value: string) => new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric" }).format(new Date(value));
  const measurements = (story?.comparisons || []).filter((item) => item.readings.length > 0).slice(0, 4);
  const recentActivity = (story?.timeline || []).slice(0, 4);
  const metrics = [{ label: t.reports, value: story?.totals.documents ?? reports.length, note: t.library }, { label: t.analysed, value: story?.totals.analyzedDocuments ?? "—", note: t.explanations }, { label: t.measurements, value: story?.totals.metricTypes ?? "—", note: t.track }];
  const actions = [{ icon: Upload, title: t.upload, detail: t.emptyCopy, href: "/" }, { icon: TrendingUp, title: t.trends, detail: t.track, href: "/dashboard/trends" }, { icon: Lightbulb, title: "Insights", detail: t.source, href: "/dashboard/insights" }, { icon: Stethoscope, title: t.history, detail: t.continue, href: "/dashboard/health-story" }, { icon: MessageCircle, title: "Ask CareClarify", detail: t.source, href: "/dashboard/ask" }];

  return <div className="dashboard-editorial">
    <section className="dashboard-intro"><div><p className="eyebrow">{t.record}</p><h1>{t.hero}</h1></div><div className="dashboard-intro-copy"><p>{t.intro}</p><div className="intro-actions"><Link href="/" className="button-primary"><Upload size={16} /> {t.upload}</Link><Link href="/dashboard/health-story" className="button-text">{t.history} <ArrowRight size={15} /></Link></div></div></section>
    <section className="metric-strip" aria-label={t.snapshot}>{metrics.map((metric) => <div key={metric.label} className="metric-strip-item"><span>{metric.label}</span><strong>{loading ? "…" : metric.value}</strong><small>{metric.note}</small></div>)}<div className="metric-strip-note"><ShieldCheck size={17} /><span>{t.source}</span></div></section>
    {error ? <section className="state-panel state-error"><p>{error}</p><Link href="/dashboard/reports" className="button-text">{t.openLibrary} <ArrowRight size={14} /></Link></section> : <><section className="dashboard-grid dashboard-grid-top"><div className="section-panel health-snapshot"><div className="section-heading"><div><p className="eyebrow">{t.latest}</p><h2>{t.snapshot}</h2></div><Link href="/dashboard/trends" className="section-link">{t.trends} <ArrowRight size={14} /></Link></div>{loading ? <LoadingLines /> : measurements.length ? <div className="measurement-list">{measurements.map((measurement) => { const latest = measurement.readings.at(-1)!; const previous = measurement.readings.length > 1 ? measurement.readings.at(-2) : null; return <article key={`${measurement.testName}-${measurement.unit}`} className="measurement-row"><div><h3>{measurement.testName}</h3><p>{date(latest.date)} · {latest.documentTitle}</p></div><div className="measurement-value"><strong>{latest.value}</strong><span>{measurement.unit}</span></div><div className="measurement-previous">{previous ? <><span>{t.previous}</span><b>{previous.value}</b></> : <span>{t.first}</span>}</div></article>; })}</div> : <EmptySnapshot t={t} />}</div><aside className="activity-panel"><div className="section-heading"><div><p className="eyebrow">{t.log}</p><h2>{t.activity}</h2></div></div>{loading ? <LoadingLines /> : recentActivity.length ? <ol className="activity-list">{recentActivity.map((item) => <li key={item.id}><span className="activity-marker"><Activity size={14} /></span><div><p>{item.hasAnalysis ? t.analysedReport : t.addedReport}</p><Link href={`/dashboard/reports/${item.id}`}>{item.title}</Link><time>{date(item.date)}</time></div></li>)}</ol> : <p className="empty-copy">{t.noActivity}</p>}</aside></section>
    <section className="section-panel report-library-preview"><div className="section-heading"><div><p className="eyebrow">{t.documentLibrary}</p><h2>{t.recentReports}</h2></div><Link href="/dashboard/reports" className="section-link">{t.openLibrary} <ArrowRight size={14} /></Link></div>{loading ? <LoadingLines /> : reports.length ? <div className="report-table"><div className="report-table-head"><span>{t.document}</span><span>{t.type}</span><span>{t.uploaded}</span><span>{t.action}</span></div>{reports.slice(0, 4).map((report) => <div className="report-table-row" key={report.id}><div><FileText size={18} /><span>{report.title}</span></div><span>{report.mimeType.includes("image") ? "Image" : "Medical report"}</span><span>{date(report.createdAt)}</span><Link href={`/dashboard/reports/${report.id}`}>{t.open} <ArrowRight size={13} /></Link></div>)}</div> : <div className="empty-library"><FileText size={26} /><div><h3>{t.emptyTitle}</h3><p>{t.emptyCopy}</p></div><Link href="/" className="button-primary">{t.upload}</Link></div>}</section></>}
    <section className="quick-actions-section"><div className="section-heading"><div><p className="eyebrow">{t.next}</p><h2>{t.continue}</h2></div></div><div className="quick-action-grid">{actions.map(({ icon: Icon, title, detail, href }) => <Link href={href} key={href} className="quick-action"><Icon size={19} /><div><h3>{title}</h3><p>{detail}</p></div><ArrowRight className="quick-action-arrow" size={16} /></Link>)}</div></section>
    <p className="dashboard-disclaimer"><CalendarDays size={14} /> {t.disclaimer}</p>
  </div>;
}
function LoadingLines() { return <div className="loading-lines"><i /><i /><i /></div>; }
function EmptySnapshot({ t }: { t: Record<string, string> }) { return <div className="empty-snapshot"><TrendingUp size={24} /><div><h3>{t.noReadings}</h3><p>{t.noReadingsCopy}</p><Link href="/" className="button-text">{t.upload} <ArrowRight size={14} /></Link></div></div>; }
