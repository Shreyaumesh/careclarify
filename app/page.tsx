"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import {
  FileText,
  Upload,
  Sparkles,
  AlertTriangle,
  Languages,
  Activity,
  Pill,
  Volume2,
  VolumeX,
  ArrowRight,
} from "lucide-react";
import { LANGUAGE_STORAGE_KEY, featureTranslations, isSupportedLanguage, savePreferredLanguage, supportedLanguages, type SupportedLanguage } from "@/lib/language-preference";
import { useLanguage } from "@/app/components/LanguageProvider";

interface SourceReference {
  pageNumber: number | null;
  evidence: string;
}

interface LabMetric {
  testName: string;
  value: string;
  status: "normal" | "warning" | "critical";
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
  alertType: "conflict" | "timing" | "general";
  message: string;
}

interface MultilingualObj {
  en?: string;
  kn?: string;
  hi?: string;
  ta?: string;
  te?: string;
}

interface AnalysisResult {
  summary: string;
  labMetrics: LabMetric[];
  prescriptions: Prescription[];
  safetyAlerts: SafetyAlert[];
  doctorQuestions: string[];
  regionalAudioText: string | MultilingualObj;
  reportCompleteness?: { totalPages: number | null; pagesProcessed: number[]; unreadablePages: number[]; testsDetected: number; valuesExtracted: number; abnormalValues: number; findingsRequiringManualVerification: number };
}

export default function Home() {
  const preferredLanguage = useLanguage();
  const t = featureTranslations[preferredLanguage];
  const [file, setFile] = useState<File | null>(null);
  const [documentType, setDocumentType] = useState<string>("lab_report");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [savedDocumentId, setSavedDocumentId] = useState<number | null>(null);

  // Multilingual & Speech
  const selectedLang = preferredLanguage;
  const [languagePickerOpen, setLanguagePickerOpen] = useState(false);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [audioNotice, setAudioNotice] = useState("");
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string | null>(null);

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
    const timer = window.setTimeout(() => {
      const saved = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
      if (!isSupportedLanguage(saved)) setLanguagePickerOpen(true);
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  const selectLanguage = (language: SupportedLanguage) => {
    savePreferredLanguage(language);
    setLanguagePickerOpen(false);
  };

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = event.target.files?.[0];
    setError("");
    setResult(null);

    if (!selectedFile) {
      setFile(null);
      return;
    }

    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
      "application/pdf",
    ];

    if (!allowedTypes.includes(selectedFile.type)) {
      setError("Please upload a JPG, PNG, WEBP, or PDF file.");
      setFile(null);
      return;
    }

    if (selectedFile.size > 10 * 1024 * 1024) {
      setError("File size must be less than 10 MB.");
      setFile(null);
      return;
    }

    setFile(selectedFile);
  };

  const handleAnalyze = async () => {
    if (!file) {
      setError("Please select a file first.");
      return;
    }

    setLoading(true);
    setError("");
    setResult(null);
    setSavedDocumentId(null);

    try {
      // Step 1: Upload the document
      const uploadForm = new FormData();
      uploadForm.append("file", file);
      uploadForm.append("documentType", documentType);

      const uploadRes = await fetch("/api/upload", {
        method: "POST",
        body: uploadForm,
      });

      const uploadData = await uploadRes.json();

      if (!uploadRes.ok) {
        throw new Error(uploadData.error || "File upload failed.");
      }

      const documentId = uploadData.documentId;
      if (!documentId) {
        throw new Error("Upload succeeded but no document ID was returned.");
      }

      setSavedDocumentId(documentId);

      // Step 2: Send the uploaded document for Gemini analysis
      const analyzeRes = await fetch("/api/analyze", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ documentId }),
      });

      const analyzeData = await analyzeRes.json();

      if (!analyzeRes.ok) {
        throw new Error(analyzeData.error || "Document analysis failed.");
      }

      if (!analyzeData.analysis) {
        throw new Error("The analysis response was empty.");
      }

      setResult(analyzeData.analysis as AnalysisResult);
    } catch (err) {
      console.error("ANALYSIS ERROR:", err);
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  // Use the configured hosted provider for every advertised locale. This avoids
  // silently replacing an unavailable regional device voice with English.
  const handleToggleVoice = async (text: string) => {
    if (isPlayingAudio) {
      stopAudio();
      return;
    }

    setAudioNotice("");

    if (!text?.trim()) {
      setAudioNotice("No text is available to play in this language.");
      return;
    }

    const hostedTtsEnabled = true;
    if (hostedTtsEnabled) {
      try {
        const response = await fetch("/api/tts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ language: selectedLang, text }),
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
          setAudioNotice(
            mediaError?.message ||
            `Audio playback failed (media error ${mediaError?.code ?? "unknown"}).`
          );
        };

        setIsPlayingAudio(true);
        await audio.play();
      } catch (error) {
        stopAudio();
        setAudioNotice(
          error instanceof Error ? error.message : "Unable to play voice audio."
        );
      }
      return;
    }

    if (!("speechSynthesis" in window)) {
      setAudioNotice("Audio playback is not supported on this device.");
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

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = langCodes[selectedLang] || "en-US";
    const targetLanguage = utterance.lang.toLowerCase().split("-")[0];
    let voices = window.speechSynthesis.getVoices();
    if (!voices.length) await new Promise<void>((resolve) => { const done = () => resolve(); window.speechSynthesis.addEventListener("voiceschanged", done, { once: true }); window.setTimeout(done, 700); });
    voices = window.speechSynthesis.getVoices();
    const voice = voices.find((item) => item.lang.toLowerCase().startsWith(targetLanguage));
    if (!voice) {
      setAudioNotice(`A ${utterance.lang} voice is not installed or available on this device. CareClarify will not substitute a different language.`);
      return;
    }
    utterance.voice = voice;
    utterance.rate = 0.95;
    utterance.onend = () => setIsPlayingAudio(false);
    utterance.onerror = () => {
      setIsPlayingAudio(false);
      setAudioNotice("Voice playback failed on this device.");
    };

    setIsPlayingAudio(true);
    window.speechSynthesis.speak(utterance);
  };

  // Helper to extract regional string
  let regionalContent = { en: "", kn: "", hi: "", ta: "", te: "" };
  if (result?.regionalAudioText) {
    if (typeof result.regionalAudioText === "object") {
      regionalContent = { ...regionalContent, ...result.regionalAudioText };
    } else {
      try {
        const parsed = JSON.parse(result.regionalAudioText);
        if (typeof parsed === "object") {
          regionalContent = { ...regionalContent, ...parsed };
        } else {
          regionalContent.en = String(result.regionalAudioText);
        }
      } catch {
        regionalContent.en = String(result.regionalAudioText);
      }
    }
  }

  const activeRegionalText =
    regionalContent[selectedLang] ||
    regionalContent.en ||
    (typeof result?.regionalAudioText === "string" ? result.regionalAudioText : "");

  return (
    <main className="min-h-screen bg-[var(--cc-bg)] text-[var(--cc-text)] py-8 px-4 sm:px-6">
      <div className="w-full space-y-8">
        {/* HEADER */}
        <header className="text-center space-y-2">
          <div className="flex justify-end"><button type="button" onClick={() => setLanguagePickerOpen(true)} className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--cc-border)] bg-[var(--cc-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--cc-text)] hover:border-[var(--cc-primary)]"><Languages size={14} /> {supportedLanguages.find((language) => language.code === selectedLang)?.nativeLabel}</button></div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[var(--cc-primary-soft)] text-[var(--cc-primary)]">
            <Sparkles size={14} /> CareClarify
          </span>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[var(--cc-text)]">
            {t.analyze}
          </h1>
          <p className="text-sm text-[var(--cc-text-muted)] max-w-lg mx-auto">
            Upload your laboratory blood work, written imaging findings, or prescription to get verified, plain-language clarity.
          </p>
        </header>

        {/* UPLOAD SECTION */}
        <section className="bg-[var(--cc-surface)] border border-[var(--cc-border)] rounded-3xl p-6 sm:p-8 shadow-sm space-y-6">
          <div>
            <h2 className="text-base font-bold text-[var(--cc-text)]">
              {t.upload}
            </h2>
            <p className="text-xs text-[var(--cc-text-muted)] mt-0.5">
              Supported formats: PDF, JPG, PNG, WEBP (Maximum 10 MB).
            </p>
          </div>

          {/* Document Type Selector */}
          <div>
            <label className="block text-xs font-semibold text-[var(--cc-text-muted)] uppercase tracking-wider mb-2">
              {t.reports}
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {[
                { id: "lab_report", label: "Lab Test (CBC, Blood)" },
                { id: "prescription", label: "Doctor Prescription" },
                { id: "radiology", label: "Written Imaging (X-Ray, MRI)" },
                { id: "other", label: "General Medical Report" },
              ].map((cat) => (
                <button
                  type="button"
                  key={cat.id}
                  onClick={() => setDocumentType(cat.id)}
                  className={`p-3 rounded-xl border text-xs font-medium text-left transition ${
                    documentType === cat.id
                      ? "border-[var(--cc-primary)] bg-[var(--cc-primary-soft)] text-[var(--cc-primary)] font-semibold shadow-sm"
                      : "border-[var(--cc-border)] bg-[var(--cc-bg-secondary)] text-[var(--cc-text)] hover:border-gray-300"
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>
          </div>

          {/* File Picker Drag Target */}
          <label
            htmlFor="file-upload"
            className="flex flex-col items-center justify-center border-2 border-dashed border-[var(--cc-border)] hover:border-[var(--cc-primary)] rounded-2xl p-8 cursor-pointer bg-[var(--cc-bg-secondary)] transition text-center"
          >
            <div className="h-12 w-12 rounded-2xl bg-white shadow-sm flex items-center justify-center text-[var(--cc-primary)] mb-3">
              <Upload size={22} />
            </div>

            <span className="text-sm font-bold text-[var(--cc-text)]">
              {t.upload}
            </span>

            <span className="text-xs text-[var(--cc-text-muted)] mt-1">
              PDF, JPG, PNG, or WEBP up to 10MB
            </span>

            <input
              id="file-upload"
              type="file"
              accept=".pdf,.jpg,.jpeg,.png,.webp"
              onChange={handleFileChange}
              className="hidden"
            />
          </label>

          {file && (
            <div className="bg-white border border-[var(--cc-border)] rounded-xl p-4 flex justify-between items-center gap-3 shadow-sm">
              <div className="flex items-center gap-3 min-w-0">
                <FileText size={22} className="text-[var(--cc-primary)] shrink-0" />
                <div className="min-w-0">
                  <p className="font-semibold text-xs text-[var(--cc-text)] truncate">{file.name}</p>
                  <p className="text-[11px] text-[var(--cc-text-muted)]">
                    {(file.size / (1024 * 1024)).toFixed(2)} MB
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setFile(null);
                  setResult(null);
                  setError("");
                }}
                className="text-xs text-red-600 hover:underline font-semibold shrink-0"
              >
                Remove
              </button>
            </div>
          )}

          {error && (
            <div className="bg-[var(--cc-critical-bg)] border border-red-200 text-[var(--cc-critical)] rounded-xl p-4 text-xs font-medium">
              {error}
            </div>
          )}

          <button
            onClick={handleAnalyze}
            disabled={!file || loading}
            className="w-full bg-[var(--cc-primary)] hover:bg-[var(--cc-primary-hover)] disabled:opacity-50 text-white font-bold py-3.5 px-4 rounded-xl shadow-sm transition text-sm flex items-center justify-center gap-2"
          >
            {loading ? (
              <>
                <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent" />
                <span>{t.loading}</span>
              </>
            ) : (
              <>
                <Sparkles size={16} />
                <span>{t.analyze}</span>
              </>
            )}
          </button>
        </section>

        {/* ANALYSIS RESULTS */}
        {result && (
          <section className="bg-[var(--cc-surface)] border border-[var(--cc-border)] rounded-3xl p-6 sm:p-8 shadow-sm space-y-8">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[var(--cc-border)]">
              <div>
                <h2 className="text-xl font-bold tracking-tight text-[var(--cc-text)]">
                  {t.analyze}
                </h2>
                <p className="text-xs text-[var(--cc-text-muted)] mt-0.5">
                  AI-extracted medical findings with evidence verification.
                </p>
              </div>

              {savedDocumentId && (
                <Link
                  href={`/dashboard/reports/${savedDocumentId}`}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--cc-primary)] hover:underline"
                >
                  <span>Open Full Report Workspace</span>
                  <ArrowRight size={13} />
                </Link>
              )}
            </div>

            {/* 1. SIMPLE EXPLANATION */}
            <div>
              <h3 className="text-sm font-bold text-[var(--cc-text)] flex items-center gap-2 mb-2">
                <Activity size={17} className="text-[var(--cc-primary)]" />
                Plain-Language Summary
              </h3>
              <p className="text-xs sm:text-sm text-[var(--cc-text)] leading-relaxed bg-[var(--cc-bg-secondary)] p-4 rounded-xl border border-[var(--cc-border)]">
                {result.summary || "No summary available."}
              </p>
            </div>

            {/* 2. LAB METRICS */}
            <div>
              <h3 className="text-sm font-bold text-[var(--cc-text)] mb-3">
                Laboratory Findings ({result.labMetrics.length})
              </h3>

              {result.labMetrics.length > 0 ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  {result.labMetrics.map((metric, index) => (
                    <div
                      key={index}
                      className="border border-[var(--cc-border)] bg-[var(--cc-bg-secondary)] rounded-xl p-4 flex flex-col justify-between"
                    >
                      <div>
                        <div className="flex justify-between items-start gap-2">
                          <span className="font-bold text-xs text-[var(--cc-text)]">
                            {metric.testName}
                          </span>
                          <span
                            className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                              metric.status === "normal"
                                ? "bg-green-100 text-green-700"
                                : metric.status === "critical"
                                ? "bg-red-100 text-red-700"
                                : "bg-amber-100 text-amber-700"
                            }`}
                          >
                            {metric.status}
                          </span>
                        </div>

                        <p className="text-base font-bold text-[var(--cc-primary)] mt-1">
                          {metric.value}
                        </p>
                        {metric.referenceRange && <p className="mt-1 text-[11px] text-[var(--cc-text-muted)]">Laboratory reference range: {metric.referenceRange}</p>}
                        <p className="mt-1 text-[10px] font-semibold text-[var(--cc-text-muted)]">Extraction: {metric.verificationStatus === "verified" ? "Evidence verified" : "Manual verification recommended"}</p>

                        <p className="text-xs text-[var(--cc-text)] mt-1.5 leading-relaxed">
                          {metric.plainEnglishExplanation}
                        </p>
                      </div>

                      {metric.sourceReference?.evidence && (
                        <div className="mt-3 pt-2.5 border-t border-[var(--cc-border)] text-[11px] text-[var(--cc-text-muted)] italic">
                          {metric.sourceReference.pageNumber ? `Page ${metric.sourceReference.pageNumber} · ` : "Page not verified · "}Evidence: &ldquo;{metric.sourceReference.evidence}&rdquo;
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[var(--cc-text-muted)]">
                  No laboratory metrics detected in this document.
                </p>
              )}
            </div>

            {result.reportCompleteness && <div className="border border-[var(--cc-border)] bg-[var(--cc-bg-secondary)] rounded-xl p-4 text-xs text-[var(--cc-text-muted)]"><h3 className="font-bold text-[var(--cc-text)]">Report processing and completeness</h3><p className="mt-2">Pages: {result.reportCompleteness.totalPages ?? "not reliably available"} total · {result.reportCompleteness.pagesProcessed.length} recorded as processed · {result.reportCompleteness.unreadablePages.length} unreadable/incomplete.</p><p className="mt-1">Tests detected: {result.reportCompleteness.testsDetected} · Values extracted: {result.reportCompleteness.valuesExtracted} · Abnormal values: {result.reportCompleteness.abnormalValues} · Manual verification: {result.reportCompleteness.findingsRequiringManualVerification}.</p></div>}

            {/* 3. PRESCRIPTIONS */}
            {result.prescriptions?.length > 0 && (
              <div>
                <h3 className="text-sm font-bold text-[var(--cc-text)] flex items-center gap-2 mb-3">
                  <Pill size={17} className="text-[var(--cc-primary)]" />
                  Prescriptions Detected
                </h3>

                <div className="grid gap-3 sm:grid-cols-2">
                  {result.prescriptions.map((med, index) => (
                    <div
                      key={index}
                      className="border border-[var(--cc-border)] bg-[var(--cc-bg-secondary)] rounded-xl p-4 space-y-2"
                    >
                      <div className="flex justify-between items-center">
                        <h4 className="font-bold text-xs text-[var(--cc-text)]">
                          {med.medicineName}
                        </h4>
                        <span className="text-[11px] font-semibold bg-[var(--cc-primary-soft)] text-[var(--cc-primary)] px-2 py-0.5 rounded">
                          {med.dosage || "As directed"}
                        </span>
                      </div>

                      <p className="text-xs text-[var(--cc-text-muted)]">
                        Frequency: <span className="text-[var(--cc-text)]">{med.frequency}</span>
                      </p>

                      <div className="flex gap-2 pt-1">
                        {[
                          { key: "morning", label: "M" },
                          { key: "afternoon", label: "A" },
                          { key: "night", label: "N" },
                        ].map((t) => (
                          <span
                            key={t.key}
                            className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                              med.timing && med.timing[t.key as keyof typeof med.timing]
                                ? "bg-[var(--cc-primary)] text-white"
                                : "bg-white text-[var(--cc-text-faint)] border border-[var(--cc-border)]"
                            }`}
                          >
                            {t.label}
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 4. SAFETY ALERTS */}
            {result.safetyAlerts?.length > 0 && (
              <div>
                <h3 className="text-sm font-bold text-[var(--cc-text)] mb-3">
                  Safety Alerts
                </h3>
                <div className="space-y-2">
                  {result.safetyAlerts.map((alert, index) => (
                    <div
                      key={index}
                      className="bg-[var(--cc-warning-bg)] border border-amber-200 text-amber-900 rounded-xl p-3.5 text-xs flex items-start gap-2"
                    >
                      <AlertTriangle size={15} className="shrink-0 mt-0.5 text-amber-700" />
                      <div>
                        <span className="font-bold uppercase text-[10px] block">
                          {alert.alertType} Alert
                        </span>
                        {alert.message}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 5. DOCTOR QUESTIONS */}
            {result.doctorQuestions?.length > 0 && (
              <div>
                <h3 className="text-sm font-bold text-[var(--cc-text)] mb-3">
                  Questions to Ask Your Doctor
                </h3>
                <ul className="space-y-2">
                  {result.doctorQuestions.map((q, index) => (
                    <li
                      key={index}
                      className="bg-[var(--cc-bg-secondary)] border border-[var(--cc-border)] rounded-xl p-3 text-xs text-[var(--cc-text)] flex items-start gap-2.5"
                    >
                      <span className="h-5 w-5 rounded-full bg-[var(--cc-primary-soft)] text-[var(--cc-primary)] font-bold flex items-center justify-center shrink-0 text-[10px]">
                        {index + 1}
                      </span>
                      <span className="pt-0.5">{q}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* 6. MULTILINGUAL & AUDIO */}
            <div>
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-bold text-[var(--cc-text)] flex items-center gap-2">
                  <Languages size={17} className="text-[var(--cc-primary)]" />
                  Multilingual Accessibility
                </h3>

                <button
                  onClick={() => handleToggleVoice(activeRegionalText)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-semibold ${
                    isPlayingAudio
                      ? "bg-red-600 text-white animate-pulse"
                      : "bg-[var(--cc-primary)] text-white hover:bg-[var(--cc-primary-hover)]"
                  }`}
                >
                  {isPlayingAudio ? <VolumeX size={14} /> : <Volume2 size={14} />}
                  <span>{isPlayingAudio ? "Stop Audio" : "Listen"}</span>
                </button>
              </div>

              {/* Language buttons */}
              <div className="flex flex-wrap gap-1.5 mb-2.5">
                {[
                  { code: "en", label: "English" },
                  { code: "kn", label: "ಕನ್ನಡ" },
                  { code: "hi", label: "हिन्दी" },
                  { code: "ta", label: "தமிழ்" },
                  { code: "te", label: "తెలుగు" },
                ].map((l) => (
                  <button
                    key={l.code}
                    onClick={() => {
                      selectLanguage(l.code as SupportedLanguage);
                      stopAudio();
                    }}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold transition ${
                      selectedLang === l.code
                        ? "bg-[var(--cc-primary)] text-white"
                        : "bg-[var(--cc-bg-secondary)] text-[var(--cc-text)]"
                    }`}
                  >
                    {l.label}
                  </button>
                ))}
              </div>

              <div className="bg-[var(--cc-bg-secondary)] border border-[var(--cc-border)] rounded-xl p-4 text-xs leading-relaxed text-[var(--cc-text)]">
                {activeRegionalText || "Translation ready for playback."}
              </div>

              {audioNotice && (
                <p className="text-[11px] text-[var(--cc-warning)] mt-1.5">
                  ℹ️ {audioNotice}
                </p>
              )}
            </div>

            {/* DISCLAIMER */}
            <div className="border-t border-[var(--cc-border)] pt-4">
              <p className="text-[11px] text-[var(--cc-text-muted)] leading-relaxed">
                This AI-generated explanation is strictly for patient health literacy and doctor visit preparation.
                Always confirm critical findings with a qualified medical professional before making any health decisions.
              </p>
            </div>
          </section>
        )}
        {languagePickerOpen && <div role="dialog" aria-modal="true" aria-labelledby="language-title" className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"><section className="w-full max-w-lg rounded-2xl border border-[var(--cc-border)] bg-[var(--cc-surface)] p-6 shadow-xl"><p className="text-xs font-semibold uppercase tracking-wider text-[var(--cc-primary)]">Welcome to CareClarify</p><h2 id="language-title" className="mt-2 text-xl font-bold text-[var(--cc-text)]">Choose your language</h2><p className="mt-2 text-sm text-[var(--cc-text-muted)]">You can change this anytime in Profile. Interface translation is introduced progressively; medical terms and original report values remain in English where needed for accuracy.</p><div className="mt-5 grid gap-2 sm:grid-cols-2">{supportedLanguages.map((language) => <button key={language.code} type="button" onClick={() => selectLanguage(language.code)} className="rounded-xl border border-[var(--cc-border)] bg-[var(--cc-bg)] px-4 py-3 text-left text-sm font-semibold text-[var(--cc-text)] hover:border-[var(--cc-primary)] hover:bg-[var(--cc-primary-soft)]"><span className="block text-base">{language.nativeLabel}</span><span className="mt-1 block text-xs font-normal text-[var(--cc-text-muted)]">{language.label}</span></button>)}</div></section></div>}
      </div>
    </main>
  );
}
