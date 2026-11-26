"use client";

import { useEffect, useState, useCallback, use } from "react";
import Link from "next/link";
import {
  Scan,
  ArrowLeft,
  ShieldAlert,
  AlertTriangle,
  CheckCircle2,
  HelpCircle,
  FileText,
  MessageSquare,
  Sparkles,
  BookOpen,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  ExternalLink,
  Activity,
  Layers,
  Heart,
  Bone,
  Wind,
  Info,
} from "lucide-react";
import type {
  XrayAnalysisResult,
} from "@/lib/xray-schema";

interface DocumentData {
  id: number;
  title: string;
  filePath: string;
  mimeType: string;
  createdAt: string;
  extracted?: {
    documentType?: string;
    examinationType?: string;
    hasWrittenReport?: boolean;
    reportFileName?: string;
    reportMimeType?: string;
    writtenText?: string;
    xrayAnalysis?: XrayAnalysisResult;
  };
}

export default function XrayDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const resolvedParams = use(params);
  const documentId = resolvedParams.id;

  const [doc, setDoc] = useState<DocumentData | null>(null);
  const [analysis, setAnalysis] = useState<XrayAnalysisResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState("");

  // Viewer state
  const [zoomLevel, setZoomLevel] = useState(1);
  const [invertColors, setInvertColors] = useState(false);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const res = await fetch(`/api/documents/${documentId}`, {
        cache: "no-store",
      });
      const data = await res.json();

      if (!res.ok || !data.success || !data.document) {
        throw new Error(data.error || "Failed to load examination details.");
      }

      setDoc(data.document);
      const extracted = data.document.extracted;
      if (extracted?.xrayAnalysis) {
        setAnalysis(extracted.xrayAnalysis);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load record.");
    } finally {
      setLoading(false);
    }
  }, [documentId]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      loadData();
    }, 0);

    return () => window.clearTimeout(timer);
  }, [loadData]);

  // Run analysis if not already completed
  const triggerAnalysis = async () => {
    try {
      setAnalyzing(true);
      setError("");

      const res = await fetch("/api/xray/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ documentId: Number(documentId) }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Analysis failed.");
      }

      setAnalysis(data.analysis);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to analyze radiograph.");
    } finally {
      setAnalyzing(false);
    }
  };

  const getRegionIcon = (region: string) => {
    switch (region) {
      case "lungs_and_airspaces":
      case "pleura":
        return <Wind size={16} className="text-sky-600" />;
      case "cardiomediastinum":
        return <Heart size={16} className="text-rose-600" />;
      case "bones_and_chest_wall":
        return <Bone size={16} className="text-amber-600" />;
      default:
        return <Activity size={16} className="text-[var(--cc-primary)]" />;
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "normal":
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
            <CheckCircle2 size={12} />
            Unremarkable / Normal
          </span>
        );
      case "abnormal_finding":
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
            <AlertTriangle size={12} />
            Observation Noted
          </span>
        );
      case "limited_view":
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-stone-200 px-2.5 py-0.5 text-[11px] font-bold text-stone-700">
            <HelpCircle size={12} />
            Limited Field
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 rounded-full bg-blue-100 px-2.5 py-0.5 text-[11px] font-bold text-blue-800">
            <HelpCircle size={12} />
            Indeterminate
          </span>
        );
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center space-y-3">
        <Sparkles size={28} className="animate-spin text-[var(--cc-primary)]" />
        <p className="text-sm font-medium text-[var(--cc-text-muted)]">
          Loading radiographic examination...
        </p>
      </div>
    );
  }

  if (error || !doc) {
    return (
      <div className="max-w-2xl mx-auto rounded-3xl border border-red-200 bg-red-50 p-8 text-center space-y-4">
        <AlertTriangle size={36} className="mx-auto text-red-600" />
        <h2 className="text-lg font-bold text-red-900">Unable to load examination</h2>
        <p className="text-sm text-red-700">{error || "Document could not be found."}</p>
        <Link
          href="/dashboard/xray"
          className="inline-flex items-center gap-2 rounded-xl bg-[var(--cc-primary)] px-4 py-2 text-xs font-semibold text-white"
        >
          <ArrowLeft size={14} /> Back to X-Rays
        </Link>
      </div>
    );
  }

  const imageUrl = `/api/files/${encodeURIComponent(doc.filePath)}`;
  const extracted = doc.extracted || {};
  const reportUrl = extracted.reportFileName
    ? `/api/files/${encodeURIComponent(extracted.reportFileName)}`
    : null;

  return (
    <div className="w-full space-y-6 pb-16">
      {/* TOP NAVIGATION & ACTIONS */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            href="/dashboard/xray"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--cc-border)] bg-[var(--cc-surface)] text-[var(--cc-text-muted)] hover:text-[var(--cc-text)] transition"
          >
            <ArrowLeft size={16} />
          </Link>
          <div>
            <h1 className="text-xl md:text-2xl font-bold tracking-tight text-[var(--cc-text)]">
              {doc.title}
            </h1>
            <p className="text-xs text-[var(--cc-text-muted)]">
              Uploaded on{" "}
              {new Date(doc.createdAt).toLocaleDateString(undefined, {
                year: "numeric",
                month: "long",
                day: "numeric",
              })}{" "}
              • {extracted.examinationType || "X-ray Examination"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {reportUrl && (
            <a
              href={reportUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--cc-border)] bg-[var(--cc-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--cc-text)] hover:bg-[var(--cc-bg)] transition shadow-sm"
            >
              <FileText size={14} className="text-[var(--cc-primary)]" />
              Attached Report
              <ExternalLink size={12} className="text-stone-400" />
            </a>
          )}
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--cc-border)] bg-[var(--cc-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--cc-text)] hover:bg-[var(--cc-bg)] transition shadow-sm"
          >
            Print Summary
          </button>
          <a
            href={`/api/xray/${encodeURIComponent(documentId)}/pdf`}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--cc-primary)] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[var(--cc-primary-hover)]"
          >
            Download PDF
          </a>
        </div>
      </div>

      {/* ANALYSIS MISSING STATE */}
      {!analysis && (
        <div className="rounded-3xl border border-amber-200 bg-amber-50/70 p-6 md:p-8 text-center space-y-4">
          <Scan size={36} className="mx-auto text-amber-700" />
          <h2 className="text-lg font-bold text-amber-950">Analysis Pending</h2>
          <p className="text-sm text-amber-800 max-w-lg mx-auto">
            This X-ray image was uploaded, but the multimodal AI breakdown has not been generated yet.
          </p>
          <button
            onClick={triggerAnalysis}
            disabled={analyzing}
            className="inline-flex items-center gap-2 rounded-2xl bg-[var(--cc-primary)] px-6 py-3 text-sm font-bold text-white shadow-md hover:bg-[var(--cc-primary-hover)] transition disabled:opacity-50"
          >
            {analyzing ? (
              <>
                <Sparkles size={16} className="animate-spin" />
                Analyzing Radiograph...
              </>
            ) : (
              <>
                <Scan size={16} />
                Generate X-Ray Understanding
              </>
            )}
          </button>
        </div>
      )}

      {analysis && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* LEFT COLUMN: INTERACTIVE IMAGE VIEWER & QUALITY ASSESSMENT (5 COLS) */}
          <div className="lg:col-span-5 space-y-6 lg:sticky lg:top-20">
            {/* VIEWER CARD */}
            <div className="rounded-3xl border border-[var(--cc-border)] bg-stone-950 p-4 shadow-lg text-white space-y-3">
              <div className="flex items-center justify-between px-2 pt-1">
                <span className="text-xs font-bold tracking-wider uppercase text-stone-400 flex items-center gap-1.5">
                  <Scan size={14} className="text-emerald-400" />
                  {extracted.examinationType || "X-ray Examination"}
                </span>
                <div className="flex items-center gap-1.5 bg-stone-900/80 rounded-lg p-1">
                  <button
                    onClick={() => setZoomLevel((z) => Math.max(0.75, z - 0.25))}
                    className="p-1.5 rounded hover:bg-stone-800 text-stone-300 hover:text-white"
                    title="Zoom out"
                  >
                    <ZoomOut size={14} />
                  </button>
                  <span className="text-[10px] font-mono font-bold px-1 text-stone-300">
                    {Math.round(zoomLevel * 100)}%
                  </span>
                  <button
                    onClick={() => setZoomLevel((z) => Math.min(2.5, z + 0.25))}
                    className="p-1.5 rounded hover:bg-stone-800 text-stone-300 hover:text-white"
                    title="Zoom in"
                  >
                    <ZoomIn size={14} />
                  </button>
                  <button
                    onClick={() => setInvertColors((inv) => !inv)}
                    className={`px-2 py-1 text-[10px] font-bold rounded ${
                      invertColors
                        ? "bg-emerald-500 text-black"
                        : "bg-stone-800 text-stone-300 hover:text-white"
                    }`}
                    title="Invert Grayscale"
                  >
                    Invert
                  </button>
                  <button
                    onClick={() => {
                      setZoomLevel(1);
                      setInvertColors(false);
                    }}
                    className="p-1.5 rounded hover:bg-stone-800 text-stone-300 hover:text-white"
                    title="Reset"
                  >
                    <RotateCcw size={14} />
                  </button>
                </div>
              </div>

              {/* IMAGE CANVAS CONTAINER */}
              <div className="relative h-80 sm:h-96 md:h-[420px] w-full overflow-hidden rounded-2xl bg-black flex items-center justify-center border border-stone-800">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={imageUrl}
                  alt={`${extracted.examinationType || "X-ray"} image`}
                  style={{
                    transform: `scale(${zoomLevel})`,
                    filter: invertColors ? "invert(1)" : "none",
                    transition: "transform 0.15s ease-out, filter 0.15s ease",
                  }}
                  className="max-h-full max-w-full object-contain select-none"
                />
              </div>

              {/* TECHNICAL METADATA STRIP */}
              <div className="grid grid-cols-3 gap-2 px-1 pt-1 text-[11px] text-stone-300">
                <div className="rounded-xl bg-stone-900/90 p-2.5 text-center">
                  <div className="text-[9px] uppercase tracking-wider text-stone-500 font-bold">
                    View
                  </div>
                  <div className="font-bold text-emerald-400 mt-0.5">
                    {analysis.imageQuality.view || "Unclear"}
                  </div>
                </div>
                <div className="rounded-xl bg-stone-900/90 p-2.5 text-center">
                  <div className="text-[9px] uppercase tracking-wider text-stone-500 font-bold">
                    Quality
                  </div>
                  <div className="font-bold capitalize text-stone-200 mt-0.5">
                    {analysis.imageQuality.rating}
                  </div>
                </div>
                <div className="rounded-xl bg-stone-900/90 p-2.5 text-center">
                  <div className="text-[9px] uppercase tracking-wider text-stone-500 font-bold">
                    Inspiration
                  </div>
                  <div className="font-bold capitalize text-stone-200 mt-0.5">
                    {analysis.imageQuality.inspiration}
                  </div>
                </div>
              </div>
            </div>

            {/* TECHNICAL QUALITY ASSESSMENT CARD */}
            <div className="rounded-3xl border border-[var(--cc-border)] bg-[var(--cc-surface)] p-5 space-y-4 shadow-sm">
              <div className="flex items-center justify-between border-b border-[var(--cc-border)] pb-3">
                <h3 className="text-sm font-bold text-[var(--cc-text)] flex items-center gap-2">
                  <Layers size={16} className="text-[var(--cc-primary)]" />
                  Technical Quality Factors
                </h3>
                <span
                  className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                    analysis.imageQuality.rating === "diagnostic"
                      ? "bg-emerald-100 text-emerald-800"
                      : "bg-amber-100 text-amber-800"
                  }`}
                >
                  {analysis.imageQuality.rating} quality
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl bg-[var(--cc-bg)] p-3">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--cc-text-muted)]">
                    Penetration
                  </p>
                  <p className="font-semibold text-[var(--cc-text)] capitalize mt-0.5">
                    {analysis.imageQuality.penetration}
                  </p>
                </div>
                <div className="rounded-xl bg-[var(--cc-bg)] p-3">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--cc-text-muted)]">
                    Rotation
                  </p>
                  <p className="font-semibold text-[var(--cc-text)] capitalize mt-0.5">
                    {analysis.imageQuality.rotation === "none" ? "Symmetric / None" : analysis.imageQuality.rotation}
                  </p>
                </div>
              </div>

              {analysis.imageQuality.technicalLimitations.length > 0 && (
                <div className="rounded-2xl bg-amber-50/80 border border-amber-200 p-3 space-y-1.5 text-xs text-amber-900">
                  <p className="font-bold flex items-center gap-1.5 text-amber-950">
                    <Info size={14} className="text-amber-700" />
                    Observed Limitations
                  </p>
                  <ul className="list-disc list-inside space-y-1 text-[11px] leading-relaxed text-amber-900">
                    {analysis.imageQuality.technicalLimitations.map((lim, idx) => (
                      <li key={idx}>{lim}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>

          {/* RIGHT COLUMN: CORE EDUCATIONAL BREAKDOWN & SYNTHESIS (7 COLS) */}
          <div className="lg:col-span-7 space-y-6">
            {/* HIGH LEVEL OVERVIEW */}
            <div className="rounded-3xl border border-[var(--cc-border)] bg-[var(--cc-surface)] p-6 md:p-8 shadow-sm space-y-4">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--cc-primary-soft)] text-[var(--cc-primary)]">
                  <Sparkles size={18} />
                </div>
                <h2 className="text-lg font-bold text-[var(--cc-text)]">
                  Educational Overview
                </h2>
              </div>
              <p className="text-sm leading-relaxed text-[var(--cc-text)] font-medium">
                {analysis.summary}
              </p>
            </div>

            {/* VISIBLE ANATOMICAL ZONES */}
            <div className="rounded-3xl border border-[var(--cc-border)] bg-[var(--cc-surface)] p-6 md:p-8 shadow-sm space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--cc-border)] pb-4">
                <div>
                  <h2 className="text-lg font-bold text-[var(--cc-text)] flex items-center gap-2">
                    <Activity size={18} className="text-[var(--cc-primary)]" />
                    Visible Anatomical Observations
                  </h2>
                  <p className="text-xs text-[var(--cc-text-muted)] mt-0.5">
                    Observations for the selected examination and visible anatomy
                  </p>
                </div>
              </div>

              {/* OBSERVATION CARDS */}
              <div className="space-y-4">
                {analysis.anatomicalObservations.map((obs, idx) => (
                  <div
                    key={idx}
                    className="rounded-2xl border border-[var(--cc-border)] bg-[var(--cc-bg)]/60 p-5 space-y-3 transition hover:border-[var(--cc-primary-muted)]"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 font-bold text-sm text-[var(--cc-text)]">
                        {getRegionIcon(obs.region)}
                        <span>{obs.label}</span>
                      </div>
                      {getStatusBadge(obs.status)}
                    </div>

                    <div className="space-y-1.5">
                      <p className="text-xs font-semibold text-[var(--cc-text)] leading-relaxed">
                        {obs.plainLanguageExplanation}
                      </p>
                      <p className="text-[11px] text-[var(--cc-text-muted)] font-mono bg-[var(--cc-surface)] p-2.5 rounded-xl border border-[var(--cc-border)] leading-relaxed">
                        Clinical observation: {obs.observation}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* WRITTEN RADIOLOGY REPORT UNDERSTANDING (IF PROVIDED) */}
            {analysis.writtenReportAnalysis.hasWrittenReport && (
              <div className="rounded-3xl border border-[var(--cc-border)] bg-[var(--cc-surface)] p-6 md:p-8 shadow-sm space-y-6">
                <div className="flex items-center justify-between border-b border-[var(--cc-border)] pb-4">
                  <div className="flex items-center gap-2">
                    <FileText className="text-[var(--cc-primary)]" size={20} />
                    <div>
                      <h2 className="text-lg font-bold text-[var(--cc-text)]">
                        Radiology Report Findings
                      </h2>
                      <p className="text-xs text-[var(--cc-text-muted)]">
                        Extracted directly from the certified radiologist&apos;s written reading
                      </p>
                    </div>
                  </div>
                  <span className="text-[11px] font-bold text-[var(--cc-primary)] bg-[var(--cc-primary-soft)] px-3 py-1 rounded-full">
                    Official Record
                  </span>
                </div>

                {/* IMPRESSION */}
                {analysis.writtenReportAnalysis.radiologistImpression && (
                  <div className="rounded-2xl bg-emerald-50/70 border border-emerald-200 p-4 space-y-1">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-800">
                      Radiologist Impression
                    </p>
                    <p className="text-sm font-semibold text-emerald-950 leading-relaxed">
                      {analysis.writtenReportAnalysis.radiologistImpression}
                    </p>
                  </div>
                )}

                {/* FINDINGS LIST */}
                {analysis.writtenReportAnalysis.radiologistFindings.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-xs font-bold uppercase tracking-wider text-[var(--cc-text-muted)]">
                      Key Written Findings
                    </p>
                    <ul className="space-y-1.5 text-xs text-[var(--cc-text)]">
                      {analysis.writtenReportAnalysis.radiologistFindings.map((finding, idx) => (
                        <li
                          key={idx}
                          className="flex items-start gap-2 rounded-xl bg-[var(--cc-bg)] p-3 border border-[var(--cc-border)]"
                        >
                          <CheckCircle2 size={14} className="text-[var(--cc-primary)] shrink-0 mt-0.5" />
                          <span>{finding}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* MEDICAL TERMINOLOGY GLOSSARY */}
                {analysis.writtenReportAnalysis.terminologyGlossary.length > 0 && (
                  <div className="space-y-3 pt-2">
                    <p className="text-xs font-bold uppercase tracking-wider text-[var(--cc-text-muted)] flex items-center gap-1.5">
                      <BookOpen size={14} className="text-[var(--cc-primary)]" />
                      Terminology Explained In Plain English
                    </p>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {analysis.writtenReportAnalysis.terminologyGlossary.map((item, idx) => (
                        <div
                          key={idx}
                          className="rounded-2xl border border-[var(--cc-border)] bg-[var(--cc-bg)] p-3.5 space-y-1"
                        >
                          <p className="text-xs font-bold text-[var(--cc-primary)]">
                            {item.term}
                          </p>
                          <p className="text-xs text-[var(--cc-text)] leading-relaxed">
                            {item.definition}
                          </p>
                          {item.contextInReport && (
                            <p className="text-[10px] text-[var(--cc-text-muted)] italic pt-1">
                              Context: &quot;{item.contextInReport}&quot;
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* CORRELATION & SYNTHESIS (IMAGE VS REPORT) */}
            {analysis.correlation.comparisonAvailable && (
              <div className="rounded-3xl border border-[var(--cc-border)] bg-[var(--cc-surface)] p-6 md:p-8 shadow-sm space-y-6">
                <div className="flex items-center gap-2 border-b border-[var(--cc-border)] pb-4">
                  <Layers className="text-[var(--cc-primary)]" size={20} />
                  <div>
                    <h2 className="text-lg font-bold text-[var(--cc-text)]">
                      Cross-Correlation: Image vs. Written Report
                    </h2>
                    <p className="text-xs text-[var(--cc-text-muted)]">
                      Comparing visible features with the radiologist&apos;s authoritative analysis
                    </p>
                  </div>
                </div>

                <p className="text-xs leading-relaxed text-[var(--cc-text)]">
                  {analysis.correlation.correlationSummary}
                </p>

                {/* AGREEMENTS */}
                {analysis.correlation.agreements.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-xs font-bold text-emerald-800 uppercase tracking-wider">
                      Points of Agreement
                    </p>
                    <ul className="space-y-1.5 text-xs">
                      {analysis.correlation.agreements.map((agree, idx) => (
                        <li
                          key={idx}
                          className="flex items-start gap-2 rounded-xl bg-emerald-50/70 border border-emerald-200 p-3 text-emerald-950"
                        >
                          <CheckCircle2 size={14} className="text-emerald-600 shrink-0 mt-0.5" />
                          <span>{agree}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* NUANCES OR SUBTLETIES */}
                {analysis.correlation.potentialDifferencesOrNuances.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-xs font-bold text-amber-800 uppercase tracking-wider">
                      Subtle Differences or Technical Nuances
                    </p>
                    <ul className="space-y-1.5 text-xs">
                      {analysis.correlation.potentialDifferencesOrNuances.map((diff, idx) => (
                        <li
                          key={idx}
                          className="flex items-start gap-2 rounded-xl bg-amber-50/70 border border-amber-200 p-3 text-amber-950"
                        >
                          <Info size={14} className="text-amber-600 shrink-0 mt-0.5" />
                          <span>{diff}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}

            {/* DOCTOR DISCUSSION QUESTIONS */}
            {analysis.doctorQuestions.length > 0 && (
              <div className="rounded-3xl border border-[var(--cc-border)] bg-[var(--cc-surface)] p-6 md:p-8 shadow-sm space-y-4">
                <div className="flex items-center gap-2 border-b border-[var(--cc-border)] pb-3">
                  <MessageSquare className="text-[var(--cc-primary)]" size={20} />
                  <div>
                    <h2 className="text-lg font-bold text-[var(--cc-text)]">
                      Questions for Your Physician
                    </h2>
                    <p className="text-xs text-[var(--cc-text-muted)]">
                      Suggested talking points for your next follow-up appointment
                    </p>
                  </div>
                </div>

                <div className="space-y-2.5">
                  {analysis.doctorQuestions.map((question, idx) => (
                    <div
                      key={idx}
                      className="flex items-start gap-3 rounded-2xl bg-[var(--cc-bg)] border border-[var(--cc-border)] p-4 text-xs font-semibold text-[var(--cc-text)]"
                    >
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--cc-primary-soft)] text-[10px] font-bold text-[var(--cc-primary)]">
                        {idx + 1}
                      </span>
                      <span className="leading-relaxed">{question}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* SAFETY & HEALTH LITERACY FOOTER */}
            <div className="rounded-3xl border border-stone-200 bg-stone-100/70 p-5 md:p-6 text-xs text-stone-700 space-y-2">
              <div className="flex items-center gap-2 font-bold text-stone-900">
                <ShieldAlert size={16} className="text-stone-700" />
                Medical Safety & Educational Notice
              </div>
              <p className="leading-relaxed">
                {analysis.educationalDisclaimer}
              </p>
              <p className="leading-relaxed text-[11px] text-stone-500">
                If you are experiencing severe shortness of breath, chest pain, coughing up blood, or dizziness, seek emergency medical care immediately.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
