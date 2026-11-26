"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Scan,
  FileText,
  AlertTriangle,
  CheckCircle2,
  Image as ImageIcon,
  ShieldAlert,
  Sparkles,
  Info,
  Clock,
  Layers,
  ChevronRight,
  X,
  FileCheck,
} from "lucide-react";
import { useLanguage } from "@/app/components/LanguageProvider";
import { featureTranslations } from "@/lib/language-preference";

interface XrayDocument {
  id: number;
  title: string;
  filePath: string;
  mimeType: string;
  createdAt: string;
  extracted?: {
    documentType?: string;
    examinationType?: string;
    hasWrittenReport?: boolean;
    xrayAnalysis?: {
      summary?: string;
      imageQuality?: {
        rating?: string;
        view?: string;
      };
    };
  };
}

export default function XrayDashboardPage() {
  const language = useLanguage();
  const t = featureTranslations[language];
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const reportInputRef = useRef<HTMLInputElement>(null);

  const [xrayFile, setXrayFile] = useState<File | null>(null);
  const [xrayPreview, setXrayPreview] = useState<string | null>(null);
  const [reportFile, setReportFile] = useState<File | null>(null);
  const [writtenText, setWrittenText] = useState("");
  const [examinationType, setExaminationType] = useState("Chest Radiograph");

  const [isDragging, setIsDragging] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitStage, setSubmitStage] = useState<"uploading" | "analyzing" | "completed">("uploading");
  const [errorMessage, setErrorMessage] = useState("");

  const [xrayList, setXrayList] = useState<XrayDocument[]>([]);
  const [loadingList, setLoadingList] = useState(true);

  // Load past X-ray examinations
  const fetchXrays = useCallback(async () => {
    try {
      setLoadingList(true);
      const res = await fetch("/api/documents", { cache: "no-store" });
      const data = await res.json();
      if (res.ok && data.success && Array.isArray(data.documents)) {
        const filtered = data.documents.filter(
          (doc: XrayDocument) =>
            doc.extracted &&
            typeof doc.extracted === "object" &&
            doc.extracted.documentType === "xray"
        );
        setXrayList(filtered);
      }
    } catch (err) {
      console.error("Failed to load past X-rays:", err);
    } finally {
      setLoadingList(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      fetchXrays();
    }, 0);

    return () => window.clearTimeout(timer);
  }, [fetchXrays]);

  // Handle image selection
  const handleXraySelect = (file: File) => {
    setErrorMessage("");
    const validMimes = ["image/jpeg", "image/png", "image/webp", "image/jpg"];
    if (!validMimes.includes(file.type.toLowerCase())) {
      setErrorMessage("Please upload an image file in JPEG, PNG, or WebP format.");
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      setErrorMessage("Image file must be under 15 MB.");
      return;
    }

    setXrayFile(file);
    const objectUrl = URL.createObjectURL(file);
    setXrayPreview(objectUrl);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleXraySelect(e.dataTransfer.files[0]);
    }
  };

  const handleReportSelect = (file: File) => {
    const validMimes = ["application/pdf", "image/jpeg", "image/png", "image/webp", "image/jpg"];
    if (!validMimes.includes(file.type.toLowerCase())) {
      setErrorMessage("Written report must be a PDF or an image.");
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      setErrorMessage("Report file must be under 15 MB.");
      return;
    }
    setReportFile(file);
  };

  // Submit and analyze flow
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!xrayFile) {
      setErrorMessage("Please select an X-ray image to understand.");
      return;
    }

    try {
      setIsSubmitting(true);
      setErrorMessage("");
      setSubmitStage("uploading");

      // 1. Upload
      const formData = new FormData();
      formData.append("xrayFile", xrayFile);
      formData.append("examinationType", examinationType);
      if (reportFile) {
        formData.append("reportFile", reportFile);
      }
      if (writtenText.trim()) {
        formData.append("writtenText", writtenText.trim());
      }

      const uploadRes = await fetch("/api/xray/upload", {
        method: "POST",
        body: formData,
      });

      const uploadJson = await uploadRes.json();
      if (!uploadRes.ok || !uploadJson.success) {
        throw new Error(uploadJson.error || "Failed to upload radiograph.");
      }

      const documentId = uploadJson.documentId;

      if (uploadJson.examinationType !== examinationType) {
        throw new Error(
          `Examination mismatch: selected "${examinationType}", but server saved "${uploadJson.examinationType || "unknown"}".`
        );
      }

      // 2. Multimodal AI Analysis
      setSubmitStage("analyzing");
      const analyzeRes = await fetch("/api/xray/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ documentId }),
      });

      const analyzeJson = await analyzeRes.json();
      if (!analyzeRes.ok || !analyzeJson.success) {
        throw new Error(analyzeJson.error || "Analysis failed. Please check the image and try again.");
      }

      setSubmitStage("completed");
      router.push(`/dashboard/xray/${documentId}`);
    } catch (err: unknown) {
      console.error("X-ray submission failed:", err);
      setErrorMessage(
        err instanceof Error ? err.message : "An unexpected error occurred during X-ray understanding."
      );
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-none mx-auto space-y-8 pb-12">
      {/* HEADER */}
      <section className="cc-feature-intro rounded-3xl border border-[var(--cc-border)] bg-[var(--cc-surface)] p-6 md:p-8 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 rounded-full bg-[var(--cc-primary-soft)] px-3 py-1 text-xs font-semibold text-[var(--cc-primary)]">
              <Scan size={14} />
              Multimodal Radiology Health Literacy
            </div>
            <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-[var(--cc-text)]">
              {t.xray}
            </h1>
            <p className="text-sm text-[var(--cc-text-muted)] max-w-2xl leading-relaxed">
              Upload an X-ray to receive clear, educational explanations of the selected anatomical region,
              image quality, and cross-reference with your radiologist&apos;s written report.
            </p>
          </div>

          <div className="flex flex-col gap-2 shrink-0">
            <Link href="/dashboard/xray/compare" className="rounded-xl border border-[var(--cc-border)] bg-[var(--cc-surface)] px-3 py-2 text-center text-xs font-semibold text-[var(--cc-primary)] hover:bg-[var(--cc-bg)]">
              {t.compare} {t.xray}
            </Link>
            <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-3 text-xs text-amber-900 max-w-xs">
              <div className="flex items-center gap-1.5 font-bold mb-1">
                <ShieldAlert size={14} className="text-amber-700" />
                Educational Companion
              </div>
              CareClarify is designed for patient health literacy, not medical diagnosis. Always discuss findings with your physician.
            </div>
          </div>
        </div>
      </section>

      {/* ERROR NOTICE */}
      {errorMessage && (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 flex items-start gap-3">
          <AlertTriangle size={18} className="shrink-0 text-red-600 mt-0.5" />
          <div className="flex-1 font-medium">{errorMessage}</div>
          <button
            onClick={() => setErrorMessage("")}
            className="text-red-600 hover:text-red-800 text-xs font-bold"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* UPLOAD FORM */}
      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="rounded-3xl border border-[var(--cc-border)] bg-[var(--cc-surface)] p-6 md:p-8 shadow-sm space-y-6">
          <div className="flex items-center gap-2 border-b border-[var(--cc-border)] pb-4">
            <Layers className="text-[var(--cc-primary)]" size={20} />
            <h2 className="text-lg font-bold text-[var(--cc-text)]">
              {t.upload} {t.xray}
            </h2>
          </div>

          {/* DRAG & DROP ZONE */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`cursor-pointer relative rounded-2xl border-2 border-dashed p-8 transition flex flex-col items-center justify-center text-center ${
              isDragging
                ? "border-[var(--cc-primary)] bg-[var(--cc-primary-soft)]"
                : xrayFile
                ? "border-emerald-300 bg-emerald-50/40"
                : "border-[var(--cc-border)] hover:border-[var(--cc-primary)] bg-[var(--cc-bg)]/50"
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => {
                if (e.target.files?.[0]) handleXraySelect(e.target.files[0]);
              }}
            />

            {xrayPreview ? (
              <div className="space-y-4 max-w-sm">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={xrayPreview}
                  alt="X-ray preview"
                  className="max-h-64 mx-auto rounded-xl shadow-md border border-[var(--cc-border)] object-contain bg-black"
                />
                <div className="flex items-center justify-center gap-2 text-xs font-bold text-emerald-800">
                  <CheckCircle2 size={16} className="text-emerald-600" />
                  {xrayFile?.name} ({(xrayFile!.size / 1024 / 1024).toFixed(2)} MB)
                </div>
                <p className="text-xs text-[var(--cc-text-muted)]">
                  Click or drag another image to replace
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--cc-primary-soft)] text-[var(--cc-primary)]">
                  <ImageIcon size={28} />
                </div>
                <div>
                  <p className="text-base font-semibold text-[var(--cc-text)]">
                    Drop your X-ray image here, or{" "}
                    <span className="text-[var(--cc-primary)] underline">browse</span>
                  </p>
                  <p className="text-xs text-[var(--cc-text-muted)] mt-1">
                    Supports JPEG, PNG, or WebP up to 15 MB
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* EXAMINATION TYPE */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[var(--cc-text-muted)] mb-2">
                Examination Study Type
              </label>
              <select
                value={examinationType}
                onChange={(e) => setExaminationType(e.target.value)}
                className="w-full rounded-xl border border-[var(--cc-border)] bg-[var(--cc-bg)] px-3.5 py-2.5 text-sm font-medium text-[var(--cc-text)] focus:border-[var(--cc-primary)] focus:outline-none"
              >
                <optgroup label="Chest">
                  <option value="Chest Radiograph">Chest Radiograph (PA / AP)</option>
                  <option value="Chest Radiograph - Posteroanterior (PA)">Chest Radiograph - PA</option>
                  <option value="Chest Radiograph - Anteroposterior (AP)">Chest Radiograph - Portable / AP</option>
                  <option value="Chest Radiograph - Lateral">Chest Radiograph - Lateral</option>
                </optgroup>
                <optgroup label="Upper Limb">
                  <option value="Hand X-ray">Hand X-ray</option>
                  <option value="Wrist X-ray">Wrist X-ray</option>
                  <option value="Shoulder X-ray">Shoulder X-ray</option>
                  <option value="Elbow X-ray">Elbow X-ray</option>
                </optgroup>
                <optgroup label="Lower Limb">
                  <option value="Knee X-ray">Knee X-ray</option>
                  <option value="Foot X-ray">Foot X-ray</option>
                  <option value="Ankle X-ray">Ankle X-ray</option>
                </optgroup>
                <optgroup label="Hip & Pelvis">
                  <option value="Hip X-ray">Hip X-ray</option>
                  <option value="Pelvis X-ray">Pelvis X-ray</option>
                </optgroup>
                <optgroup label="Spine">
                  <option value="Cervical Spine X-ray">Cervical Spine X-ray</option>
                  <option value="Thoracic Spine X-ray">Thoracic Spine X-ray</option>
                  <option value="Lumbar Spine X-ray">Lumbar Spine X-ray</option>
                </optgroup>
              </select>
            </div>
            <div className="rounded-xl bg-[var(--cc-bg)]/80 border border-[var(--cc-border)] p-3.5 flex items-start gap-2.5 text-xs text-[var(--cc-text-muted)]">
              <Info size={16} className="text-[var(--cc-primary)] shrink-0 mt-0.5" />
              <span>
                Choose the examination that matches the body region and view written on your imaging request or report.
              </span>
            </div>
          </div>
        </div>

        {/* OPTIONAL WRITTEN REPORT SECTION */}
        <div className="rounded-3xl border border-[var(--cc-border)] bg-[var(--cc-surface)] p-6 md:p-8 shadow-sm space-y-6">
          <div className="flex items-center justify-between border-b border-[var(--cc-border)] pb-4">
            <div className="flex items-center gap-2">
              <FileText className="text-[var(--cc-primary)]" size={20} />
              <h2 className="text-lg font-bold text-[var(--cc-text)]">
                2. Attached Radiology Report (Optional but Recommended)
              </h2>
            </div>
            <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-[var(--cc-primary-soft)] text-[var(--cc-primary)]">
              Best for Cross-Verification
            </span>
          </div>

          <p className="text-xs text-[var(--cc-text-muted)]">
            If your clinic or hospital provided a written report (impressions, findings, or radiologist conclusions),
            attach it here. CareClarify will compare image observations against the radiologist&apos;s official findings and define complex terms.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* FILE ATTACHMENT */}
            <div className="space-y-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-[var(--cc-text-muted)]">
                Upload Report Document (PDF or Photo)
              </label>
              <div
                onClick={() => reportInputRef.current?.click()}
                className={`cursor-pointer rounded-2xl border border-[var(--cc-border)] p-4 flex items-center justify-between transition hover:border-[var(--cc-primary)] ${
                  reportFile ? "bg-emerald-50/50 border-emerald-300" : "bg-[var(--cc-bg)]/50"
                }`}
              >
                <input
                  ref={reportInputRef}
                  type="file"
                  accept="application/pdf,image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files?.[0]) handleReportSelect(e.target.files[0]);
                  }}
                />
                <div className="flex items-center gap-3 truncate">
                  <div className="h-10 w-10 shrink-0 rounded-xl bg-[var(--cc-primary-soft)] text-[var(--cc-primary)] flex items-center justify-center">
                    <FileCheck size={20} />
                  </div>
                  <div className="truncate">
                    <p className="text-sm font-semibold text-[var(--cc-text)] truncate">
                      {reportFile ? reportFile.name : "Select PDF or Image"}
                    </p>
                    <p className="text-xs text-[var(--cc-text-muted)]">
                      {reportFile
                        ? `${(reportFile.size / 1024 / 1024).toFixed(2)} MB`
                        : "Up to 15 MB"}
                    </p>
                  </div>
                </div>
                {reportFile && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setReportFile(null);
                    }}
                    className="p-1 rounded-full hover:bg-black/10 text-stone-500"
                  >
                    <X size={16} />
                  </button>
                )}
              </div>
            </div>

            {/* OR PASTE TEXT */}
            <div className="space-y-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-[var(--cc-text-muted)]">
                Or Paste Report Text / Impression
              </label>
              <textarea
                rows={3}
                value={writtenText}
                onChange={(e) => setWrittenText(e.target.value)}
                placeholder="e.g. 'FINDINGS: The lungs are clear. No pleural effusion. IMPRESSION: Normal chest radiograph.'"
                className="w-full rounded-2xl border border-[var(--cc-border)] bg-[var(--cc-bg)] p-3 text-xs text-[var(--cc-text)] focus:border-[var(--cc-primary)] focus:outline-none placeholder:text-stone-400"
              />
            </div>
          </div>
        </div>

        {/* SUBMIT BUTTON & PROGRESS */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
          <Link
            href="/dashboard"
            className="text-xs font-semibold text-[var(--cc-text-muted)] hover:text-[var(--cc-text)] transition"
          >
            ← Return to Dashboard
          </Link>

          <button
            type="submit"
            disabled={!xrayFile || isSubmitting}
            className={`inline-flex items-center gap-2.5 rounded-2xl px-8 py-3.5 text-sm font-bold shadow-md transition ${
              !xrayFile || isSubmitting
                ? "bg-stone-300 text-stone-500 cursor-not-allowed"
                : "bg-[var(--cc-primary)] text-white hover:bg-[var(--cc-primary-hover)] active:scale-95"
            }`}
          >
            {isSubmitting ? (
              <>
                <Sparkles size={18} className="animate-spin" />
                {submitStage === "uploading" && "Uploading scan & documents..."}
                {submitStage === "analyzing" && "Analyzing anatomical zones & report..."}
                {submitStage === "completed" && "Finalizing results..."}
              </>
            ) : (
              <>
                <Scan size={18} />
                Understand X-Ray Now
              </>
            )}
          </button>
        </div>
      </form>

      {/* PAST EXAMINATIONS SECTION */}
      <section className="space-y-4 pt-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--cc-border)] pb-3">
          <h2 className="text-lg font-bold text-[var(--cc-text)] flex items-center gap-2">
            <Clock size={18} className="text-[var(--cc-primary)]" />
            Previous X-Ray Examinations
          </h2>
          <div className="flex items-center gap-3"><Link href="/dashboard/xray/compare" className="rounded-lg border border-[var(--cc-border)] bg-[var(--cc-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--cc-primary)] hover:bg-[var(--cc-bg)]">{t.compare} {t.xray}</Link><span className="text-xs font-semibold text-[var(--cc-text-muted)]">{xrayList.length} {t.saved}</span></div>
        </div>

        {loadingList ? (
          <div className="p-8 text-center text-xs text-[var(--cc-text-muted)]">
            {t.loading}
          </div>
        ) : xrayList.length === 0 ? (
          <div className="rounded-2xl border border-[var(--cc-border)] bg-[var(--cc-surface)] p-8 text-center space-y-2">
            <p className="text-sm font-semibold text-[var(--cc-text)]">
              No X-ray scans uploaded yet
            </p>
            <p className="text-xs text-[var(--cc-text-muted)] max-w-md mx-auto">
              Your X-ray examinations and educational explanations will be securely saved here for easy review and doctor visits.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {xrayList.map((doc) => {
              const analysis = doc.extracted?.xrayAnalysis;
              const quality = analysis?.imageQuality?.rating;

              return (
                <Link
                  key={doc.id}
                  href={`/dashboard/xray/${doc.id}`}
                  className="group rounded-2xl border border-[var(--cc-border)] bg-[var(--cc-surface)] p-5 transition hover:border-[var(--cc-primary)] hover:shadow-md flex flex-col justify-between"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 shrink-0 rounded-xl bg-stone-900 text-white flex items-center justify-center font-bold text-xs shadow-inner">
                          <Scan size={20} />
                        </div>
                        <div>
                          <h3 className="text-sm font-bold text-[var(--cc-text)] group-hover:text-[var(--cc-primary)] transition truncate max-w-[200px] sm:max-w-[260px]">
                            {doc.title}
                          </h3>
                          <p className="text-[11px] text-[var(--cc-text-muted)]">
                            {new Date(doc.createdAt).toLocaleDateString(undefined, {
                              year: "numeric",
                              month: "short",
                              day: "numeric",
                            })}
                          </p>
                        </div>
                      </div>

                      {quality && (
                        <span
                          className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md ${
                            quality === "diagnostic"
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {quality} quality
                        </span>
                      )}
                    </div>

                    {analysis?.summary && (
                      <p className="text-xs text-[var(--cc-text-muted)] line-clamp-2 leading-relaxed">
                        {analysis.summary}
                      </p>
                    )}
                  </div>

                  <div className="mt-4 pt-3 border-t border-[var(--cc-border)] flex items-center justify-between text-xs font-semibold text-[var(--cc-primary)]">
                    <span>View full breakdown</span>
                    <ChevronRight
                      size={16}
                      className="transition transform group-hover:translate-x-1"
                    />
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
