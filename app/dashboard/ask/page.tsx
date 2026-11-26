"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  ArrowRight,
  FileText,
  HeartPulse,
  MessageCircle,
  Send,
  Sparkles,
  User,
  Loader2,
  ShieldCheck,
  Plus,
  MessageSquare,
  Clock,
} from "lucide-react";
import { useLanguage } from "@/app/components/LanguageProvider";
import { featureTranslations } from "@/lib/language-preference";

interface Source {
  documentId: number;
  title: string;
  uploadedAt: string;
  analyzed: boolean;
  evidence?: string;
}

interface ChatMessage {
  id?: number;
  role: "user" | "assistant";
  content: string;
  sources?: Source[];
  createdAt?: string;
}

interface ChatSession {
  id: number;
  title: string;
  createdAt: string;
  updatedAt: string;
  messageCount: number;
  lastMessage: string;
}

interface SelectableDocument { id: number; title: string; createdAt: string; extracted?: { documentType?: string } }

const suggestions = [
  "Summarize my uploaded medical reports.",
  "What measurements appear in multiple reports?",
  "Explain my latest blood test in simple language.",
  "What questions should I ask my doctor?",
];

export default function AskCareClarifyPage() {
  const language = useLanguage();
  const t = featureTranslations[language];
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<number | null>(null);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [error, setError] = useState("");
  const [lastQuestion, setLastQuestion] = useState("");
  const [documents, setDocuments] = useState<SelectableDocument[]>([]);
  const [selectedDocumentId, setSelectedDocumentId] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  const loadSessions = useCallback(async () => {
    const response = await fetch("/api/chat-sessions", {
      cache: "no-store",
    });

    const data = await response.json();

    if (!response.ok || !data.success) {
      throw new Error(data.error || "Unable to load chat history.");
    }

    setSessions(data.sessions || []);
    return (data.sessions || []) as ChatSession[];
  }, []);

  const openSession = useCallback(async (id: number) => {
    setHistoryLoading(true);
    setError("");

    try {
      const response = await fetch(`/api/chat-sessions/${id}`, {
        cache: "no-store",
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.error || "Unable to open conversation.");
      }

      setActiveSessionId(id);
      setMessages(
        (data.messages || []).map((message: ChatMessage) => ({
          id: message.id,
          role: message.role,
          content: message.content,
          createdAt: message.createdAt,
        }))
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to open conversation."
      );
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function initialize() {
      try {
        const loadedSessions = await loadSessions();

        if (cancelled) return;

        if (loadedSessions.length > 0) {
          await openSession(loadedSessions[0].id);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load chat history."
          );
        }
      } finally {
        if (!cancelled) setHistoryLoading(false);
      }
    }

    void initialize();

    return () => {
      cancelled = true;
    };
  }, [loadSessions, openSession]);

  useEffect(() => {
    let cancelled = false;
    async function loadDocuments() {
      try {
        const response = await fetch("/api/documents", { cache: "no-store" });
        const data = await response.json();
        if (!cancelled && response.ok && data.success) setDocuments(data.documents || []);
      } catch { /* Chat remains usable across all records. */ }
    }
    void loadDocuments();
    return () => { cancelled = true; };
  }, []);

  function startNewConversation() {
    if (loading) return;

    setActiveSessionId(null);
    setMessages([]);
    setInput("");
    setError("");
  }

  async function sendMessage(text: string) {
    const question = text.trim();

    if (!question || loading) return;

    setInput(""); setLastQuestion(question);
    setLoading(true);
    setError("");

    let currentSessionId = activeSessionId;

    try {
      // Create a database conversation when this is the first message.
      if (!currentSessionId) {
        const createResponse = await fetch("/api/chat-sessions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title: question.slice(0, 65) }),
        });

        const createdData = await createResponse.json();

        if (!createResponse.ok || !createdData.success) {
          throw new Error(
            createdData.error || "Unable to create conversation."
          );
        }

        currentSessionId = Number(createdData.session.id);
        setActiveSessionId(currentSessionId);
      }

      setMessages((current) => [
        ...current,
        { role: "user", content: question },
      ]);

      const response = await fetch("/api/health-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: question,
          sessionId: currentSessionId,
          documentId: selectedDocumentId || undefined,
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.error || "Unable to get an answer.");
      }

      setMessages((current) => [
        ...current,
        {
          role: "assistant",
          content: data.reply,
          sources: data.sources || [],
        },
      ]);

      await loadSessions();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong."
      );

      // The user question may already be saved. Refresh history to avoid
      // losing track of the conversation after an AI provider error.
      try {
        await loadSessions();
      } catch {
        // Keep the original error visible.
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="w-full space-y-6">
      <div>
        <Link
          href="/dashboard"
          className="mb-3 inline-flex items-center gap-1 text-xs font-semibold text-[var(--cc-text-muted)] hover:text-[var(--cc-primary)]"
        >
          <ArrowRight className="rotate-180" size={14} />
          Back to Dashboard
        </Link>

        <div className="cc-feature-intro flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--cc-primary-soft)] text-[var(--cc-primary)]">
              <HeartPulse size={25} />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-[var(--cc-text)]">
                {t.ask}
              </h1>
              <p className="text-sm text-[var(--cc-text-muted)]">
                Your health records, one conversation.
              </p>
            </div>
          </div>

          <button
            onClick={startNewConversation}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-xl bg-[var(--cc-primary)] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[var(--cc-primary-hover)] disabled:opacity-40"
          >
            <Plus size={15} />
            {t.newConversation}
          </button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {[
          {
            icon: FileText,
            title: "Multiple reports",
            desc: "Use your analyzed documents",
          },
          {
            icon: ShieldCheck,
            title: "Grounded answers",
            desc: "Avoid unsupported assumptions",
          },
          {
            icon: MessageCircle,
            title: "Ask naturally",
            desc: "Follow up in simple language",
          },
        ].map((item) => (
          <div
            key={item.title}
            className="flex items-center gap-3 rounded-2xl border border-[var(--cc-border)] bg-[var(--cc-surface)] p-4"
          >
            <item.icon
              className="shrink-0 text-[var(--cc-primary)]"
              size={21}
            />
            <div>
              <p className="text-xs font-bold text-[var(--cc-text)]">
                {item.title}
              </p>
              <p className="mt-1 text-[10px] text-[var(--cc-text-muted)]">
                {item.desc}
              </p>
            </div>
          </div>
        ))}
      </div>

      <div className="grid min-h-[650px] gap-4 lg:grid-cols-[minmax(280px,320px)_minmax(0,1fr)]">
        {/* Conversation history */}
        <aside className="overflow-hidden rounded-2xl border border-[var(--cc-border)] bg-[var(--cc-surface)]">
          <div className="border-b border-[var(--cc-border)] p-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-[var(--cc-text)]">
                {language === "en" ? "Your conversations" : t.newConversation}
              </h2>
              <span className="rounded-full bg-[var(--cc-primary-soft)] px-2 py-1 text-[10px] font-semibold text-[var(--cc-primary)]">
                {sessions.length}
              </span>
            </div>
            <p className="mt-1 text-[10px] text-[var(--cc-text-muted)]">
              Saved automatically to your account
            </p>
          </div>

          <div className="max-h-[540px] space-y-2 overflow-y-auto p-3">
            {historyLoading && sessions.length === 0 && (
              <div className="flex items-center gap-2 p-3 text-xs text-[var(--cc-text-muted)]">
                <Loader2 size={15} className="animate-spin" />
                {t.loading}
              </div>
            )}

            {!historyLoading && sessions.length === 0 && (
              <div className="px-3 py-8 text-center">
                <MessageSquare
                  className="mx-auto text-[var(--cc-text-muted)]"
                  size={25}
                />
                <p className="mt-3 text-xs font-semibold text-[var(--cc-text)]">
                  No conversations yet
                </p>
                <p className="mt-1 text-[10px] leading-relaxed text-[var(--cc-text-muted)]">
                  Start asking questions. Your conversations will appear here.
                </p>
              </div>
            )}

            {sessions.map((session) => (
              <button
                key={session.id}
                onClick={() => openSession(session.id)}
                disabled={loading || historyLoading}
                className={`w-full rounded-xl border p-3 text-left transition ${
                  activeSessionId === session.id
                    ? "border-[var(--cc-primary)] bg-[var(--cc-primary-soft)]"
                    : "border-transparent bg-[var(--cc-bg)] hover:border-[var(--cc-border)]"
                } disabled:opacity-50`}
              >
                <div className="flex items-start gap-2">
                  <MessageSquare
                    size={15}
                    className="mt-0.5 shrink-0 text-[var(--cc-primary)]"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-[var(--cc-text)]">
                      {session.title}
                    </p>
                    <p className="mt-1 truncate text-[10px] text-[var(--cc-text-muted)]">
                      {session.lastMessage || "No messages yet"}
                    </p>
                    <div className="mt-2 flex items-center gap-1 text-[9px] text-[var(--cc-text-muted)]">
                      <Clock size={10} />
                      {new Date(session.updatedAt).toLocaleDateString()}
                      <span className="ml-auto">
                        {session.messageCount} messages
                      </span>
                    </div>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </aside>

        {/* Main chat */}
        <section className="flex min-h-[650px] flex-col overflow-hidden rounded-2xl border border-[var(--cc-border)] bg-[var(--cc-surface)] shadow-sm">
          <div className="flex items-center gap-3 border-b border-[var(--cc-border)] p-4">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--cc-primary-soft)] text-[var(--cc-primary)]">
              <Sparkles size={19} />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold text-[var(--cc-text)]">
                CareClarify AI Assistant
              </p>
              <p className="text-[10px] text-[var(--cc-text-muted)]">
                Answers grounded in your accessible uploaded records
              </p>
            </div>
            <span className="ml-auto flex shrink-0 items-center gap-1.5 rounded-full bg-[var(--cc-primary-soft)] px-2.5 py-1 text-[10px] font-semibold text-[var(--cc-primary)]">
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--cc-primary)]" />
              AI assistant
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2 border-b border-[var(--cc-border)] bg-[var(--cc-bg)] px-4 py-2">
            <label htmlFor="ask-report-context" className="text-[10px] font-semibold text-[var(--cc-text-muted)]">{t.context}</label>
            <select id="ask-report-context" value={selectedDocumentId} onChange={(event) => setSelectedDocumentId(event.target.value)} disabled={loading} className="min-w-0 flex-1 rounded-lg border border-[var(--cc-border)] bg-[var(--cc-surface)] px-2 py-1.5 text-[11px] text-[var(--cc-text)]">
              <option value="">{t.allReports}</option>
              {documents.map((document) => <option key={document.id} value={document.id}>{document.title} · {new Date(document.createdAt).toLocaleDateString()}</option>)}
            </select>
          </div>

          <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-6">
            {historyLoading && messages.length === 0 && (
              <div className="flex items-center justify-center gap-2 py-16 text-xs text-[var(--cc-text-muted)]">
                <Loader2 size={18} className="animate-spin" />
                {t.loading}
              </div>
            )}

            {!historyLoading && messages.length === 0 && (
              <div className="mx-auto max-w-xl py-12 text-center">
                <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-3xl bg-[var(--cc-primary-soft)] text-[var(--cc-primary)]">
                  <HeartPulse size={32} />
                </div>
                <h2 className="text-xl font-bold text-[var(--cc-text)]">
                  How can I help you understand your health records?
                </h2>
                <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-[var(--cc-text-muted)]">
                  Ask questions about your uploaded reports. I will use
                  available records and identify when information is missing.
                </p>

                <div className="mt-7 grid gap-2 text-left sm:grid-cols-2">
                  {suggestions.map((suggestion) => (
                    <button
                      key={suggestion}
                      onClick={() => sendMessage(suggestion)}
                      disabled={loading || historyLoading}
                      className="flex items-center justify-between gap-3 rounded-xl border border-[var(--cc-border)] bg-[var(--cc-bg)] p-3 text-left text-xs font-medium text-[var(--cc-text)] transition hover:border-[var(--cc-primary)] hover:bg-[var(--cc-primary-soft)]"
                    >
                      {suggestion}
                      <ArrowRight
                        size={14}
                        className="shrink-0 text-[var(--cc-primary)]"
                      />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((message, index) => (
              <div
                key={message.id ?? `${message.role}-${index}`}
                className={`flex gap-3 ${
                  message.role === "user" ? "justify-end" : "justify-start"
                }`}
              >
                {message.role === "assistant" && (
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--cc-primary-soft)] text-[var(--cc-primary)]">
                    <HeartPulse size={17} />
                  </div>
                )}

                <div
                  className={`max-w-[88%] space-y-3 ${
                    message.role === "user" ? "items-end" : ""
                  }`}
                >
                  <div
                    className={`whitespace-pre-wrap rounded-2xl px-4 py-3 text-xs leading-relaxed ${
                      message.role === "user"
                        ? "rounded-br-sm bg-[var(--cc-primary)] text-white"
                        : "rounded-bl-sm border border-[var(--cc-border)] bg-[var(--cc-bg)] text-[var(--cc-text)]"
                    }`}
                  >
                    {message.content}
                  </div>

                  {message.role === "assistant" &&
                    message.sources &&
                    message.sources.length > 0 && (
                      <div className="rounded-xl border border-[var(--cc-border)] bg-[var(--cc-surface)] p-3">
                        <p className="mb-2 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[var(--cc-text-muted)]">
                          <FileText size={13} />
                          {t.reports}
                        </p>
                        <div className="space-y-2">
                          {message.sources.map((source) => <div key={source.documentId}>
                            <Link href={`/dashboard/reports/${source.documentId}`} className="flex items-center justify-between gap-3 text-[11px] text-[var(--cc-primary)] hover:underline">
                              <span className="truncate">{source.title}</span><span className="shrink-0 text-[10px] text-[var(--cc-text-muted)]">{source.analyzed ? "Analyzed" : "Pending"}</span>
                            </Link>
                            {source.evidence && <p className="pl-1 text-[10px] text-[var(--cc-text-muted)]">{source.evidence}</p>}
                          </div>)}
                        </div>
                        <p className="mt-2 text-[9px] text-[var(--cc-text-muted)]">
                          These are the report records selected as relevant
                          context for this response.
                        </p>
                      </div>
                    )}
                </div>

                {message.role === "user" && (
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--cc-primary)] text-white">
                    <User size={16} />
                  </div>
                )}
              </div>
            ))}

            {loading && (
              <div className="flex items-center gap-3 text-xs text-[var(--cc-text-muted)]">
                <Loader2
                  className="animate-spin text-[var(--cc-primary)]"
                  size={18}
                />
                {t.loading}
              </div>
            )}

            {error && <div className="flex items-center justify-between gap-3 border border-[var(--cc-critical)] bg-[var(--cc-critical-bg)] p-3 text-xs text-[var(--cc-critical)]"><span>{error}</span><button onClick={() => sendMessage(lastQuestion)} disabled={!lastQuestion || loading} className="shrink-0 font-bold underline">{t.retry}</button></div>}

            <div ref={bottomRef} />
          </div>

          <form
            onSubmit={(event) => {
              event.preventDefault();
              void sendMessage(input);
            }}
            className="border-t border-[var(--cc-border)] bg-[var(--cc-bg)] p-4"
          >
            <div className="flex items-end gap-2 rounded-2xl border border-[var(--cc-border)] bg-[var(--cc-surface)] p-2 shadow-sm focus-within:border-[var(--cc-primary)]">
              <textarea
                value={input}
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    void sendMessage(input);
                  }
                }}
                rows={2}
                maxLength={2000}
                placeholder="Ask something about your uploaded health reports..."
                className="max-h-32 min-h-10 flex-1 resize-y bg-transparent px-2 py-2 text-xs text-[var(--cc-text)] outline-none placeholder:text-[var(--cc-text-muted)]"
              />
              <button
                type="submit"
                disabled={loading || !input.trim() || historyLoading}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--cc-primary)] text-white transition hover:bg-[var(--cc-primary-hover)] disabled:opacity-40"
                aria-label="Send message"
              >
                <Send size={17} />
              </button>
            </div>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 px-1">
              <p className="text-[9px] text-[var(--cc-text-muted)]">
                Enter to send · Shift + Enter for a new line
              </p>
              <p className="text-[9px] text-[var(--cc-text-muted)]">
                AI explanations are not medical diagnoses.
              </p>
            </div>
          </form>
        </section>
      </div>
    </div>
  );
}
