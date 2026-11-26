"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  FileText, Sparkles, ExternalLink, RefreshCw, Upload,
  Search, FlaskConical, Pill, Image as ImageIcon,
  FolderOpen, ShieldCheck
} from "lucide-react";
import { reportsTranslations } from "@/lib/language-preference";
import { useLanguage } from "@/app/components/LanguageProvider";

interface Report {
  id: number;
  title: string;
  filePath: string;
  mimeType: string;
  createdAt: string;
}

type Category = "All" | "Lab Reports" | "Prescriptions" | "X-rays" | "Other";

function getCategory(report: Report): Exclude<Category, "All"> {
  const text = `${report.title} ${report.filePath}`.toLowerCase();

  if (/xray|x-ray|radiograph|radiology/.test(text)) return "X-rays";
  if (/presc|medication|medicine|tablet|drug/.test(text)) return "Prescriptions";
  if (/lab|blood|cbc|test report|pathology/.test(text)) return "Lab Reports";

  return "Other";
}

function getIcon(category: Category) {
  if (category === "X-rays") return ImageIcon;
  if (category === "Prescriptions") return Pill;
  if (category === "Lab Reports") return FlaskConical;
  return FileText;
}

function formatDate(value: string, locale: string) {
  return new Date(value).toLocaleDateString(locale, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

const categories: Category[] = [
  "All", "Lab Reports", "Prescriptions", "X-rays", "Other"
];

export default function ReportsPage() {
  const language = useLanguage();
  const t = reportsTranslations[language];
  const locale = ({ en: "en-IN", kn: "kn-IN", hi: "hi-IN", ta: "ta-IN", te: "te-IN" } as const)[language];
  const [reports, setReports] = useState<Report[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState<Category>("All");

  const loadReports = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const response = await fetch("/api/documents", { cache: "no-store" });
      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.error || "Unable to load reports.");
      }

      setReports(result.documents || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadReports();
    }, 0);

    return () => window.clearTimeout(timer);
  }, [loadReports]);

  const counts = useMemo(() => {
    const result: Record<Category, number> = {
      All: reports.length,
      "Lab Reports": 0,
      Prescriptions: 0,
      "X-rays": 0,
      Other: 0,
    };

    reports.forEach((report) => result[getCategory(report)]++);
    return result;
  }, [reports]);

  const filteredReports = useMemo(() => {
    const query = search.trim().toLowerCase();

    return reports.filter((report) => {
      const matchesCategory =
        activeCategory === "All" || getCategory(report) === activeCategory;

      const matchesSearch =
        !query ||
        report.title.toLowerCase().includes(query) ||
        String(report.id).includes(query);

      return matchesCategory && matchesSearch;
    });
  }, [reports, search, activeCategory]);

  return (
    <main className="reports-page">
      <section className="reports-hero">
        <div>
          <p className="reports-eyebrow">
            <FolderOpen size={14} /> {t.eyebrow}
          </p>
          <h1>{t.title}</h1>
          <p className="reports-subtitle">
            {t.subtitle}
          </p>
        </div>

        <Link href="/" className="reports-upload-button">
          <Upload size={16} /> {t.firstUpload}
        </Link>
      </section>

      <section className="reports-trust-strip">
        <div className="reports-count-icon">
          <FileText size={21} />
        </div>
        <div>
          <strong>{loading ? "…" : reports.length}</strong>
          <span>{t.saved}</span>
        </div>
        <div className="reports-trust-message">
          <ShieldCheck size={18} />
          {t.connected}
        </div>
      </section>

      <section className="reports-library">
        <div className="reports-library-heading">
          <div>
            <h2>{t.library}</h2>
            <p>{t.libraryCopy}</p>
          </div>
          <button
            onClick={loadReports}
            disabled={loading}
            className="reports-refresh"
          >
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
            {t.refresh}
          </button>
        </div>

        <div className="reports-search">
          <Search size={18} />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={t.search}
            aria-label={t.search}
          />
          {search && (
            <button onClick={() => setSearch("")} aria-label="Clear search">
              {t.all}
            </button>
          )}
        </div>

        <div className="reports-filters" aria-label="Filter reports by category">
          {categories.map((category) => (
            <button
              key={category}
              onClick={() => setActiveCategory(category)}
              className={activeCategory === category ? "active" : ""}
              aria-pressed={activeCategory === category}
            >
              {category === "All" ? t.all : category === "Lab Reports" ? t.lab : category === "Prescriptions" ? t.prescriptions : category === "X-rays" ? t.xrays : t.other}
              <span>{counts[category]}</span>
            </button>
          ))}
        </div>

        <div className="reports-results-label">
          {t.showing} {filteredReports.length} / {reports.length} {t.documents}
        </div>

        {loading && (
          <div className="reports-empty">
            <RefreshCw size={25} className="animate-spin" />
            <p>{t.loading}</p>
          </div>
        )}

        {!loading && error && (
          <div className="reports-empty reports-error">
            <p>{error}</p>
            <button onClick={loadReports}>{t.retry}</button>
          </div>
        )}

        {!loading && !error && filteredReports.length === 0 && (
          <div className="reports-empty">
            <FolderOpen size={34} />
            <h3>{reports.length === 0 ? t.empty : t.noMatch}</h3>
            <p>
              {reports.length === 0
                ? t.emptyCopy
                : t.tryAnother}
            </p>
            {reports.length === 0 && (
              <Link href="/" className="reports-upload-button">
                <Upload size={15} /> {t.firstUpload}
              </Link>
            )}
          </div>
        )}

        {!loading && !error && filteredReports.length > 0 && (
          <div className="reports-list">
            {filteredReports.map((report) => {
              const category = getCategory(report);
              const Icon = getIcon(category);
              const cleanPath = report.filePath
                ? report.filePath.replace(/^(\/)?uploads\//, "")
                : "";
              const secureDownloadUrl = `/api/files/${cleanPath}`;

              return (
                <article className="reports-item" key={report.id}>
                  <div className={`reports-file-icon ${category.toLowerCase().replaceAll(" ", "-")}`}>
                    <Icon size={21} />
                  </div>

                  <div className="reports-item-info">
                    <h3>{report.title}</h3>
                    <div className="reports-item-meta">
                      <span className="reports-category">{category === "Lab Reports" ? t.lab : category === "Prescriptions" ? t.prescriptions : category === "X-rays" ? t.xrays : t.other}</span>
                      <span>·</span>
                      <span>{t.uploaded} {formatDate(report.createdAt, locale)}</span>
                      <span>·</span>
                      <span>{t.report} #{report.id}</span>
                    </div>
                    <span className="reports-mime">{report.mimeType}</span>
                  </div>

                  <div className="reports-item-actions">
                    <Link
                      href={`/dashboard/reports/${report.id}`}
                      className="reports-explanation-button"
                    >
                      <Sparkles size={14} />
                      {t.explanation}
                    </Link>

                    <a
                      href={secureDownloadUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="reports-original-button"
                    >
                      {t.original} <ExternalLink size={13} />
                    </a>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}
