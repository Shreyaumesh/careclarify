"use client";

import { useEffect, useState, useRef } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  FileText,
  ArrowLeft,
  AlertTriangle,
  CheckCircle,
  Languages,
  Activity,
  MessageCircle,
  Volume2,
  VolumeX,
  Printer,
  Sparkles,
  Send,
  Pill,
  Clock,
  ExternalLink,
  ShieldAlert,
  BookOpen,
} from "lucide-react";
import { useLanguage } from "@/app/components/LanguageProvider";
import { featureTranslations, savePreferredLanguage, type SupportedLanguage } from "@/lib/language-preference";

interface SourceReference {
  pageNumber: number | null;
  evidence: string;
}

interface Metric {
  testName: string;
  value: string;
  status: string;
  plainEnglishExplanation: string;
  unit?: string;
  referenceRange?: string;
  verificationStatus?: "verified" | "manual_verification_needed";
  sourceReference?: SourceReference;
}

interface Prescription {
  medicineName: string;
  dosage: string;
  frequency: string;
  timing: {
    morning: boolean;
    afternoon: boolean;
    night: boolean;
  };
}

interface SafetyAlert {
  alertType?: string;
  message?: string;
}

interface MultilingualObj {
  en?: string;
  kn?: string;
  hi?: string;
  ta?: string;
  te?: string;
}

interface Analysis {
  summary: string;
  labMetrics: Metric[];
  prescriptions: Prescription[];
  safetyAlerts: SafetyAlert[];
  doctorQuestions: string[];
  regionalAudioText: string | MultilingualObj;
  documentId: number;
}

interface DocumentData {
  id: number;
  title: string;
  filePath: string;
  mimeType: string;
  createdAt: string;
}

interface ReportResponse {
  success: boolean;
  document: DocumentData;
  analysis: Analysis | null;
  error?: string;
}

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

interface TermExplanation {
  term: string;
  explanation: string;
  source: { relatedMeasurement?: { name: string; value: string; evidence: string | null } | null };
}

export default function ReportDetailsPage() {
  const preferredLanguage = useLanguage();
  const t = featureTranslations[preferredLanguage];
  const params = useParams<{ id: string }>();
  const id = params?.id;

  const [data, setData] = useState<ReportResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Multilingual state
  const selectedLang = preferredLanguage;

  // SpeechSynthesis state
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [audioError, setAudioError] = useState("");
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string | null>(null);

  // Chat state
  const [showChat, setShowChat] = useState(false);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [inputMessage, setInputMessage] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const [termExplanation, setTermExplanation] = useState<TermExplanation | null>(null);
  const [termLoading, setTermLoading] = useState("");
  const [termError, setTermError] = useState("");
  const [lastTerm, setLastTerm] = useState("");
  const chatBottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    async function loadReport() {
      try {
        setLoading(true);
        setError("");
        const response = await fetch(`/api/documents/${id}`);
        const result = await response.json();

        if (!response.ok || !result.success) {
          throw new Error(result.error || "Unable to load report.");
        }

        setData(result);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Something went wrong.");
      } finally {
        setLoading(false);
      }
    }

    if (id) loadReport();
  }, [id]);

  const stopAudio = () => {
    if (typeof window !== "undefined" && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
    if (audioRef.current) {
      const audio = audioRef.current;
      audioRef.current = null;

      // Detach handlers before clearing src to prevent false media errors.
      audio.onended = null;
      audio.onerror = null;
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
    }
    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = null;
    }
    setIsPlayingAudio(false);
  };

  useEffect(() => {
    return () => {
      stopAudio();
    };
  }, []);

  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatMessages, chatLoading]);

  // Multilingual voice playback: Sarvam for Kannada/Telugu, browser for other languages
  const handleToggleVoice = async (textToRead: string) => {
    if (isPlayingAudio) {
      stopAudio();
      return;
    }

    setAudioError("");

    if (!textToRead?.trim()) {
      setAudioError("No text is available to play in this language.");
      return;
    }

    // The server validates the selected locale and never substitutes English for
    // an unavailable regional language.
    const hostedTtsEnabled = true;
    if (hostedTtsEnabled) {
      try {
        const response = await fetch("/api/tts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ language: selectedLang, text: textToRead }),
        });

        const data = await response.json();
        if (!response.ok || !data.audio) {
          throw new Error(data.error || "Unable to generate voice audio.");
        }

        const binary = atob(data.audio);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) {
          bytes[i] = binary.charCodeAt(i);
        }

        console.info("CareClarify decoded audio format", {
          byteLength: bytes.length,
          first16Bytes: Array.from(bytes.slice(0, 16))
            .map(byte => byte.toString(16).padStart(2, "0"))
            .join(" "),
          declaredContentType: data.contentType,
        });

        const blob = new Blob([bytes], {
          type: data.contentType || "audio/mpeg",
        });
        const audioUrl = URL.createObjectURL(blob);
        audioUrlRef.current = audioUrl;

        const audio = new Audio(audioUrl);
        audioRef.current = audio;

        audio.onended = () => {
          stopAudio();
        };
        audio.onerror = () => {
          const mediaError = audio.error;
          console.warn("CareClarify audio playback error", {
            code: mediaError?.code,
            message: mediaError?.message,
            readyState: audio.readyState,
            networkState: audio.networkState,
          });
          stopAudio();
          setAudioError(
            mediaError?.message ||
            `Audio playback failed (media error ${mediaError?.code ?? "unknown"}).`
          );
        };

        setIsPlayingAudio(true);
        await audio.play();
      } catch (error) {
        stopAudio();
        setAudioError(
          error instanceof Error ? error.message : "Unable to play voice audio."
        );
      }
      return;
    }

    if (!("speechSynthesis" in window)) {
      setAudioError("Voice playback is not supported on this browser.");
      return;
    }

    window.speechSynthesis.cancel();

    const langCodes: Record<string, string> = {
      en: "en-IN",
      kn: "kn-IN",
      hi: "hi-IN",
      ta: "ta-IN",
      te: "te-IN",
    };

    const utterance = new SpeechSynthesisUtterance(textToRead);
    utterance.lang = langCodes[selectedLang] || "en-US";
    const targetLanguage = utterance.lang.toLowerCase().split("-")[0];
    let voices = window.speechSynthesis.getVoices();
    if (!voices.length) await new Promise<void>((resolve) => { const done = () => resolve(); window.speechSynthesis.addEventListener("voiceschanged", done, { once: true }); window.setTimeout(done, 700); });
    voices = window.speechSynthesis.getVoices();
    const voice = voices.find((item) => item.lang.toLowerCase().startsWith(targetLanguage));
    if (!voice) {
      setAudioError(`A ${utterance.lang} voice is not installed or available on this device. CareClarify will not substitute a different language.`);
      return;
    }
    utterance.voice = voice;
    utterance.rate = 0.95;
    utterance.onend = () => setIsPlayingAudio(false);
    utterance.onerror = () => {
      setIsPlayingAudio(false);
      setAudioError("Voice playback failed on this device.");
    };

    setIsPlayingAudio(true);
    window.speechSynthesis.speak(utterance);
  };

  // Handle Ask Your Report Chat
  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputMessage.trim() || chatLoading) return;

    const userText = inputMessage.trim();
    setInputMessage("");
    const newHistory: ChatMessage[] = [...chatMessages, { role: "user", content: userText }];
    setChatMessages(newHistory);
    setChatLoading(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          documentId: Number(id),
          message: userText,
          history: chatMessages.slice(-6),
        }),
      });

      const resData = await res.json();
      if (!res.ok || !resData.success) {
        throw new Error(resData.error || "Failed to get answer.");
      }

      setChatMessages([...newHistory, { role: "assistant", content: resData.reply }]);
    } catch {
      setChatMessages([
        ...newHistory,
        {
          role: "assistant",
          content: "Sorry, I encountered an issue retrieving the answer from your report. Please try again.",
        },
      ]);
    } finally {
      setChatLoading(false);
    }
  };

  const explainTerm = async (term: string) => {
    if (termLoading) return;
    setTermLoading(term); setLastTerm(term); setTermError(""); setTermExplanation(null);
    try {
      const response = await fetch("/api/term-explanation", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ documentId: Number(id), term }) });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.error || "Unable to explain this term.");
      setTermExplanation(result);
    } catch (reason) { setTermError(reason instanceof Error ? reason.message : "Unable to explain this term."); }
    finally { setTermLoading(""); }
  };

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto py-16 text-center space-y-3">
        <div className="animate-spin rounded-full h-8 w-8 border-3 border-[var(--cc-primary)] border-t-transparent mx-auto" />
        <p className="text-sm text-[var(--cc-text-muted)]">Loading your verified health explanation...</p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="max-w-3xl mx-auto py-12 px-4">
        <div className="bg-[var(--cc-critical-bg)] border border-red-200 text-[var(--cc-critical)] rounded-2xl p-6 text-sm">
          {error || "Report not found."}
        </div>
        <Link
          href="/dashboard/reports"
          className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--cc-primary)]"
        >
          <ArrowLeft size={14} /> Back to Reports
        </Link>
      </div>
    );
  }

  const { document, analysis } = data;

  // Extract clean filename for secure download link
  const safeFilename = document.filePath ? document.filePath.replace(/^(\/)?uploads\//, "") : "";
  const secureFileUrl = `/api/files/${safeFilename}`;

  // Parse regional text
  let regionalContent = { en: "", kn: "", hi: "", ta: "", te: "" };
  if (analysis?.regionalAudioText) {
    if (typeof analysis.regionalAudioText === "object") {
      regionalContent = { ...regionalContent, ...analysis.regionalAudioText };
    } else {
      try {
        const parsed = JSON.parse(analysis.regionalAudioText);
        if (typeof parsed === "object") {
          regionalContent = { ...regionalContent, ...parsed };
        } else {
          regionalContent.en = String(analysis.regionalAudioText);
        }
      } catch {
        regionalContent.en = String(analysis.regionalAudioText);
      }
    }
  }

  const activeRegionalText =
    regionalContent[selectedLang] ||
    regionalContent.en ||
    (typeof analysis?.regionalAudioText === "string" ? analysis.regionalAudioText : "");

  return (
    <main className="space-y-6 max-w-none mx-auto">
      {/* Top Navigation & Print Trigger */}
      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <Link
          href="/dashboard/reports"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--cc-text-muted)] hover:text-[var(--cc-primary)] transition"
        >
          <ArrowLeft size={15} /> {t.reports}
        </Link>

        <div className="flex items-center gap-2">
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 bg-[var(--cc-surface)] hover:bg-[var(--cc-bg-secondary)] border border-[var(--cc-border)] px-3.5 py-2 rounded-xl text-xs font-semibold text-[var(--cc-text)] transition shadow-sm"
          >
            <Printer size={15} className="text-[var(--cc-primary)]" />
            {t.reports} (PDF)
          </button>
        </div>
      </div>

      {/* Report Header Card */}
      <section className="bg-[var(--cc-surface)] border border-[var(--cc-border)] rounded-2xl p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="h-12 w-12 rounded-xl bg-[var(--cc-primary-soft)] flex items-center justify-center text-[var(--cc-primary)]">
              <FileText size={24} />
            </div>
            <div>
              <h1 className="text-3xl font-bold tracking-tight text-[var(--cc-text)]">{document.title}</h1>
              <p className="text-xs text-[var(--cc-text-muted)] mt-0.5">
                Uploaded {new Date(document.createdAt).toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" })} • Report #{document.id}
              </p>
            </div>
          </div>

          <a
            href={secureFileUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--cc-border)] bg-[var(--cc-surface)] px-4 py-2 text-xs font-semibold text-[var(--cc-primary)] hover:bg-[var(--cc-primary-soft)] transition shadow-sm"
          >
            <span>View Original Document</span>
            <ExternalLink size={13} />
          </a>
        </div>
      </section>

      {!analysis ? (
        <section className="rounded-2xl border border-amber-200 bg-[var(--cc-warning-bg)] p-6">
          <h2 className="font-semibold text-amber-900 text-sm">No analysis saved yet</h2>
          <p className="mt-1 text-xs text-amber-800">
            This document has been received, but an explanation has not yet been processed.
          </p>
        </section>
      ) : (
        <>
          {/* 1. Plain English Summary */}
          <section className="bg-[var(--cc-surface)] border border-[var(--cc-border)] rounded-2xl p-6 shadow-sm">
            <div className="flex items-center gap-2 mb-3">
              <Activity className="text-[var(--cc-primary)]" size={20} />
              <h2 className="text-2xl font-bold text-[var(--cc-text)]">
                {t.analyze}
              </h2>
            </div>
            <p className="text-lg leading-relaxed text-[var(--cc-text)] font-normal">
              {analysis.summary}
            </p>
          </section>

          {/* 2. Laboratory Results & Evidence Grounding */}
          <section className="bg-[var(--cc-surface)] border border-[var(--cc-border)] rounded-2xl p-6 shadow-sm space-y-4">
            <div>
              <h2 className="text-2xl font-bold text-[var(--cc-text)]">
                {t.reports}
              </h2>
              <p className="text-xs text-[var(--cc-text-muted)] mt-0.5">
                Measured parameters with exact citations directly grounded from your report page.
              </p>
            </div>

            {analysis.labMetrics?.length > 0 ? (
              <div className="grid gap-3 sm:grid-cols-2">
                {analysis.labMetrics.map((metric, idx) => {
                  const status = metric.status?.toLowerCase();
                  const isNormal = status === "normal";
                  const isCritical = status === "critical";

                  return (
                    <div
                      key={idx}
                      className="border border-[var(--cc-border)] bg-[var(--cc-bg-secondary)] rounded-xl p-4 flex flex-col justify-between"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="font-bold text-sm text-[var(--cc-text)]">{metric.testName}</h3>
                          <span
                            className={`text-xs font-bold uppercase px-2 py-0.5 rounded-full shrink-0 ${
                              isNormal
                                ? "bg-green-100 text-green-700"
                                : isCritical
                                ? "bg-red-100 text-red-700"
                                : "bg-amber-100 text-amber-700"
                            }`}
                          >
                            {metric.status || "Unspecified"}
                          </span>
                        </div>

                        <p className="text-2xl font-bold text-[var(--cc-primary)] mt-1.5 tracking-tight">
                          {metric.value}
                        </p>
                        {metric.referenceRange && <p className="mt-1 text-sm text-[var(--cc-text-muted)]">Laboratory reference range: {metric.referenceRange}</p>}
                        <p className="mt-1 text-xs font-semibold text-[var(--cc-text-muted)]">{metric.verificationStatus === "verified" ? "Evidence verified" : "Manual verification recommended"}</p>

                        <p className="text-base leading-7 text-[var(--cc-text)] mt-3">
                          {metric.plainEnglishExplanation}
                        </p>
                        <button onClick={() => explainTerm(metric.testName)} disabled={Boolean(termLoading)} className="mt-3 inline-flex items-center gap-1 text-[11px] font-bold text-[var(--cc-amber)] hover:underline disabled:opacity-50"><BookOpen size={13} />{termLoading === metric.testName ? "Explaining…" : `Explain ${metric.testName}`}</button>
                      </div>

                      {/* Source Reference Grounding Box */}
                      <div className="mt-4 pt-3 border-t border-[var(--cc-border)]">
                        <div className="flex items-center justify-between text-[10px] text-[var(--cc-text-muted)] font-semibold mb-1">
                          <span className="uppercase tracking-wider">Grounding Evidence</span>
                          {metric.sourceReference?.pageNumber && (
                            <span className="bg-white/80 px-1.5 py-0.5 rounded border border-[var(--cc-border)]">
                              Page {metric.sourceReference.pageNumber}
                            </span>
                          )}
                        </div>

                        {metric.sourceReference?.evidence?.trim() ? (
                          <p className="text-sm leading-relaxed italic bg-white/70 p-3 rounded-lg border border-[var(--cc-border)] text-[var(--cc-text)]">
                            &ldquo;{metric.sourceReference.evidence}&rdquo;
                          </p>
                        ) : (
                          <p className="text-sm text-[var(--cc-text-muted)] italic">
                            No direct excerpt captured.
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs text-[var(--cc-text-muted)] py-4 text-center">
                No specific blood or laboratory test values detected in this document.
              </p>
            )}
          </section>

          {(termExplanation || termError) && <section className="border border-[var(--cc-border)] bg-[var(--cc-bg-secondary)] p-5 no-print">
            <div className="flex items-center gap-2"><BookOpen className="text-[var(--cc-amber)]" size={18} /><h2 className="text-lg font-bold text-[var(--cc-text)]">Medical term simplifier{termExplanation ? `: ${termExplanation.term}` : ""}</h2></div>
            {termError ? <div className="mt-3 flex items-center justify-between gap-3 text-xs text-[var(--cc-critical)]"><span>{termError}</span><button onClick={() => explainTerm(lastTerm)} className="font-bold underline">Retry</button></div> : termExplanation && <><p className="mt-3 whitespace-pre-wrap text-xs leading-relaxed text-[var(--cc-text)]">{termExplanation.explanation}</p>{termExplanation.source.relatedMeasurement && <p className="mt-3 border-t border-[var(--cc-border)] pt-3 text-sm text-[var(--cc-text-muted)]">Related recorded measurement: <span className="font-bold text-[var(--cc-text)]">{termExplanation.source.relatedMeasurement.name} — {termExplanation.source.relatedMeasurement.value}</span></p>}<p className="mt-3 text-[10px] text-[var(--cc-text-muted)]">This is an educational explanation. A term alone cannot establish a diagnosis.</p></>}
          </section>}

          {/* 3. Structured Prescriptions Card Reader */}
          <section className="bg-[var(--cc-surface)] border border-[var(--cc-border)] rounded-2xl p-6 shadow-sm space-y-4">
            <div className="flex items-center gap-2">
              <Pill className="text-[var(--cc-primary)]" size={20} />
              <h2 className="text-2xl font-bold text-[var(--cc-text)]">
                {t.reports}
              </h2>
            </div>

            {analysis.prescriptions?.length > 0 ? (
              <div className="grid gap-3 sm:grid-cols-2">
                {analysis.prescriptions.map((p, idx) => (
                  <div
                    key={idx}
                    className="border border-[var(--cc-border)] bg-[var(--cc-bg-secondary)] rounded-xl p-4 space-y-2.5"
                  >
                    <div className="flex items-center justify-between">
                      <h3 className="font-bold text-sm text-[var(--cc-text)]">
                        {p.medicineName || "Prescribed Item"}
                      </h3>
                      <span className="text-xs bg-[var(--cc-primary-soft)] text-[var(--cc-primary)] px-2 py-0.5 rounded-md font-semibold">
                        {p.dosage || "Dosage per Doctor"}
                      </span>
                    </div>

                    <p className="text-xs text-[var(--cc-text-muted)]">
                      Frequency: <span className="text-[var(--cc-text)] font-medium">{p.frequency || "As directed"}</span>
                    </p>

                    {/* Timing Schedule Badges */}
                    <div className="pt-2 border-t border-[var(--cc-border)]">
                      <p className="text-[10px] uppercase font-semibold text-[var(--cc-text-muted)] mb-1.5 flex items-center gap-1">
                        <Clock size={11} /> Timing Schedule
                      </p>
                      <div className="flex gap-2">
                        {[
                          { key: "morning", label: "Morning" },
                          { key: "afternoon", label: "Afternoon" },
                          { key: "night", label: "Night" },
                        ].map((t) => {
                          const active = p.timing && p.timing[t.key as keyof typeof p.timing];
                          return (
                            <span
                              key={t.key}
                              className={`text-[10px] font-semibold px-2.5 py-1 rounded-lg border transition ${
                                active
                                  ? "bg-[var(--cc-primary)] text-white border-transparent"
                                  : "bg-white/60 text-[var(--cc-text-muted)] border-[var(--cc-border)]"
                              }`}
                            >
                              {t.label}
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[var(--cc-text-muted)] py-3">
                No active medication prescriptions identified in this report.
              </p>
            )}
          </section>

          {/* 4. Safety Alerts */}
          <section className="bg-[var(--cc-surface)] border border-[var(--cc-border)] rounded-2xl p-6 shadow-sm space-y-3">
            <div className="flex items-center gap-2">
              <ShieldAlert className="text-[var(--cc-warning)]" size={20} />
              <h2 className="text-2xl font-bold text-[var(--cc-text)]">
                Health &amp; Safety Alerts
              </h2>
            </div>

            {analysis.safetyAlerts?.length > 0 ? (
              <div className="space-y-2.5">
                {analysis.safetyAlerts.map((alert, idx) => (
                  <div
                    key={idx}
                    className="p-3.5 rounded-xl border border-amber-200 bg-[var(--cc-warning-bg)] text-xs text-amber-900 flex items-start gap-2.5"
                  >
                    <AlertTriangle size={16} className="text-amber-700 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold uppercase tracking-wider text-[10px] text-amber-800">
                        {alert.alertType || "Notice"}
                      </p>
                      <p className="mt-0.5">{alert.message}</p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex items-center gap-2 text-xs text-[var(--cc-success)] p-3 bg-[var(--cc-success-bg)] rounded-xl border border-green-200">
                <CheckCircle size={16} />
                <span>No urgent clinical conflicts or drug safety warnings identified.</span>
              </div>
            )}
          </section>

          {/* 5. Doctor Visit Questions */}
          <section className="bg-[var(--cc-surface)] border border-[var(--cc-border)] rounded-2xl p-6 shadow-sm space-y-3">
            <div className="flex items-center gap-2">
              <MessageCircle className="text-[var(--cc-primary)]" size={20} />
              <h2 className="text-2xl font-bold text-[var(--cc-text)]">
                Smart Doctor Visit Preparation
              </h2>
            </div>
            <p className="text-xs text-[var(--cc-text-muted)]">
              Concrete questions you can bring directly to your next clinician appointment:
            </p>

            {analysis.doctorQuestions?.length > 0 ? (
              <ul className="space-y-2 pt-1">
                {analysis.doctorQuestions.map((q, idx) => (
                  <li
                    key={idx}
                    className="p-3 bg-[var(--cc-bg-secondary)] border border-[var(--cc-border)] rounded-xl text-xs text-[var(--cc-text)] flex items-start gap-2.5"
                  >
                    <span className="h-5 w-5 rounded-full bg-[var(--cc-primary-soft)] text-[var(--cc-primary)] font-bold flex items-center justify-center shrink-0 text-[10px]">
                      {idx + 1}
                    </span>
                    <span className="pt-0.5">{q}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-[var(--cc-text-muted)]">
                No specific follow-up questions formulated.
              </p>
            )}
          </section>

          {/* 6. Multilingual Explanations & Voice Playback */}
          <section className="bg-[var(--cc-surface)] border border-[var(--cc-border)] rounded-2xl p-6 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--cc-border)]">
              <div className="flex items-center gap-2">
                <Languages className="text-[var(--cc-primary)]" size={20} />
                <h2 className="text-2xl font-bold text-[var(--cc-text)]">
                  Multilingual Accessibility &amp; Voice
                </h2>
              </div>

              {/* Voice playback button */}
              <button
                onClick={() => handleToggleVoice(activeRegionalText)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
                  isPlayingAudio
                    ? "bg-red-600 text-white animate-pulse"
                    : "bg-[var(--cc-primary)] hover:bg-[var(--cc-primary-hover)] text-white shadow-sm"
                }`}
              >
                {isPlayingAudio ? (
                  <>
                    <VolumeX size={15} />
                    <span>Stop Audio</span>
                  </>
                ) : (
                  <>
                    <Volume2 size={15} />
                    <span>Listen Aloud</span>
                  </>
                )}
              </button>
            </div>

            {/* Language tabs */}
            <div className="flex flex-wrap gap-1.5">
              {[
                { code: "en", label: "English" },
                { code: "kn", label: "ಕನ್ನಡ (Kannada)" },
                { code: "hi", label: "हिन्दी (Hindi)" },
                { code: "ta", label: "தமிழ் (Tamil)" },
                { code: "te", label: "తెలుగు (Telugu)" },
              ].map((lang) => (
                <button
                  key={lang.code}
                  onClick={() => {
                    savePreferredLanguage(lang.code as SupportedLanguage);
                    stopAudio();
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                    selectedLang === lang.code
                      ? "bg-[var(--cc-primary)] text-white shadow-sm"
                      : "bg-[var(--cc-bg-secondary)] text-[var(--cc-text)] hover:bg-[var(--cc-primary-soft)]"
                  }`}
                >
                  {lang.label}
                </button>
              ))}
            </div>

            {/* Regional Text Display Box */}
            <div className="p-4 bg-[var(--cc-bg-secondary)] border border-[var(--cc-border)] rounded-xl">
              <p
                className={`text-xs leading-relaxed text-[var(--cc-text)] whitespace-pre-wrap ${
                  selectedLang === "kn"
                    ? "font-regional-kn text-sm"
                    : selectedLang === "hi"
                    ? "font-regional-hi text-sm"
                    : selectedLang === "ta"
                    ? "font-regional-ta text-sm"
                    : selectedLang === "te"
                    ? "font-regional-te text-sm"
                    : ""
                }`}
              >
                {activeRegionalText || "Explanation in this language is being prepared."}
              </p>
            </div>

            {audioError && (
              <p className="text-[11px] text-[var(--cc-warning)] italic">
                ℹ️ {audioError}
              </p>
            )}
          </section>

          {/* 7. Ask Your Report AI Chat (Collapsible) */}
          <section className="bg-[var(--cc-surface)] border border-[var(--cc-border)] rounded-2xl p-6 shadow-sm space-y-4 no-print">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="text-[var(--cc-primary)]" size={20} />
                <h2 className="text-2xl font-bold text-[var(--cc-text)]">
                  {t.ask}
                </h2>
              </div>

              <button
                onClick={() => setShowChat(!showChat)}
                className="text-xs font-semibold text-[var(--cc-primary)] hover:underline"
              >
                {showChat ? "Minimize Conversation" : "Open Assistant →"}
              </button>
            </div>

            {showChat ? (
              <div className="border border-[var(--cc-border)] bg-[var(--cc-bg-secondary)] rounded-xl p-4 space-y-3">
                <div className="max-h-80 overflow-y-auto space-y-2.5 pr-1">
                  {chatMessages.length === 0 && (
                    <div className="text-center py-6 text-xs text-[var(--cc-text-muted)]">
                      Ask any specific question about this report (e.g. &ldquo;Is my hemoglobin normal?&rdquo; or &ldquo;What do my results mean?&rdquo;)
                    </div>
                  )}

                  {chatMessages.map((msg, i) => (
                    <div
                      key={i}
                      className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
                    >
                      <div
                        className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs ${
                          msg.role === "user"
                            ? "bg-[var(--cc-primary)] text-white rounded-br-none"
                            : "bg-white border border-[var(--cc-border)] text-[var(--cc-text)] rounded-bl-none shadow-sm"
                        }`}
                      >
                        {msg.content}
                      </div>
                    </div>
                  ))}

                  {chatLoading && (
                    <div className="flex justify-start">
                      <div className="bg-white border border-[var(--cc-border)] text-[var(--cc-text-muted)] rounded-2xl px-3 py-2 text-xs flex items-center gap-2 shadow-sm">
                        <div className="animate-pulse flex space-x-1">
                          <div className="h-1.5 w-1.5 bg-[var(--cc-primary)] rounded-full"></div>
                          <div className="h-1.5 w-1.5 bg-[var(--cc-primary)] rounded-full"></div>
                          <div className="h-1.5 w-1.5 bg-[var(--cc-primary)] rounded-full"></div>
                        </div>
                        <span>Reviewing report citations...</span>
                      </div>
                    </div>
                  )}
                  <div ref={chatBottomRef} />
                </div>

                <form onSubmit={handleSendMessage} className="flex gap-2 pt-2">
                  <input
                    type="text"
                    value={inputMessage}
                    onChange={(e) => setInputMessage(e.target.value)}
                    placeholder="Ask a clarifying question about this report..."
                    className="flex-1 px-3.5 py-2.5 text-xs rounded-xl border border-[var(--cc-border)] bg-white text-[var(--cc-text)] focus:outline-none focus:border-[var(--cc-primary)] shadow-sm"
                  />
                  <button
                    type="submit"
                    disabled={chatLoading || !inputMessage.trim()}
                    className="bg-[var(--cc-primary)] text-white px-4 py-2.5 rounded-xl text-xs font-semibold hover:bg-[var(--cc-primary-hover)] transition disabled:opacity-50 shadow-sm"
                  >
                    <Send size={14} />
                  </button>
                </form>
              </div>
            ) : (
              <p className="text-xs text-[var(--cc-text-muted)]">
                Have questions about specific lab ranges or findings? Click &ldquo;Open Assistant&rdquo; to converse with AI grounded strictly in this document&apos;s data.
              </p>
            )}
          </section>

          {/* Printable Health Summary Container (Shown cleanly when printing) */}
          <div className="print-summary hidden">
            <h1 className="text-2xl font-bold mb-1">CareClarify Medical Summary</h1>
            <p className="text-sm text-gray-600 mb-4">
              Document: {document.title} • Date: {new Date(document.createdAt).toLocaleDateString()}
            </p>

            <h2 className="text-lg font-bold mt-4 mb-2">Overview</h2>
            <p className="text-sm mb-4 leading-relaxed">{analysis.summary}</p>

            <h2 className="text-lg font-bold mt-4 mb-2">Key Laboratory Findings</h2>
            <table className="w-full text-left text-xs border border-gray-300 mb-4">
              <thead>
                <tr className="bg-gray-100 border-b border-gray-300">
                  <th className="p-2">Test Name</th>
                  <th className="p-2">Result</th>
                  <th className="p-2">Status</th>
                  <th className="p-2">Explanation</th>
                </tr>
              </thead>
              <tbody>
                {analysis.labMetrics?.map((m, i) => (
                  <tr key={i} className="border-b border-gray-200">
                    <td className="p-2 font-semibold">{m.testName}</td>
                    <td className="p-2">{m.value}</td>
                    <td className="p-2 uppercase">{m.status}</td>
                    <td className="p-2">{m.plainEnglishExplanation}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            {analysis.doctorQuestions?.length > 0 && (
              <>
                <h2 className="text-lg font-bold mt-4 mb-2">Questions for Clinician</h2>
                <ul className="list-disc pl-5 text-sm space-y-1 mb-4">
                  {analysis.doctorQuestions.map((q, i) => (
                    <li key={i}>{q}</li>
                  ))}
                </ul>
              </>
            )}

            <p className="text-xs text-gray-500 mt-8 border-t pt-4">
              CONFIDENTIAL: Generated by CareClarify for patient informational review. This report is an AI assistive explanation and is not a clinical diagnosis or treatment prescription.
            </p>
          </div>
        </>
      )}

      {/* Safety Disclaimer Footer */}
      <footer className="bg-[var(--cc-primary-soft)] border border-[var(--cc-border)] rounded-2xl p-4 text-xs text-[var(--cc-text)] leading-relaxed">
        <strong>CareClarify Medical Notice:</strong> AI-generated health explanations and voice translations are designed
        strictly for patient health literacy and doctor visit preparation. Never alter, discontinue, or initiate any medical
        treatment without consulting a licensed physician.
      </footer>
    </main>
  );
}
