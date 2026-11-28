"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { fadeOpacity, formatTimeLeft } from "@/lib/countdown";
import { findBlockedContent } from "@/lib/prefilter";
import { appendUnique, fetchPage, fetchPages } from "@/lib/feedClient";

type Message = {
  id: string;
  content: string;
  likes: number;
  createdAt: string;
  expiresAt: string;
};

const CHAR_CAP = 2000;
const CHAR_WARN = 1800;

const LS_KEY_LIKES = "ghostboard.likedMessageIds";
const LS_KEY_FLAGS = "ghostboard.flaggedMessageIds";

function readIdSet(key: string): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return new Set();
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return new Set();
    return new Set(parsed.filter((x): x is string => typeof x === "string"));
  } catch {
    return new Set();
  }
}

function writeIdSet(key: string, ids: Set<string>): void {
  try {
    localStorage.setItem(key, JSON.stringify([...ids]));
  } catch {
    /* ignore */
  }
}

function formatPostedAt(iso: string): string {
  const d = new Date(iso);
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  const yyyy = d.getFullYear();
  const hh = String(d.getHours()).padStart(2, "0");
  const mi = String(d.getMinutes()).padStart(2, "0");
  const ss = String(d.getSeconds()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd} · ${hh}:${mi}:${ss}`;
}

type MessageBoardProps = {
  /** When true, show Remove and allow unauthenticated DELETE. Server mirrors NEXT_PUBLIC_ALLOW_PUBLIC_DELETE. */
  allowPublicDelete: boolean;
  /** Likes UI unless explicitly set to false on server. */
  enableLikes: boolean;
  /** Flag UI only when true on server. */
  enableFlags: boolean;
};

export function MessageBoard({ allowPublicDelete, enableLikes, enableFlags }: MessageBoardProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedRefreshing, setFeedRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [likedIds, setLikedIds] = useState<Set<string>>(() => new Set());
  const [flaggedIds, setFlaggedIds] = useState<Set<string>>(() => new Set());
  const [likeBusyIds, setLikeBusyIds] = useState<Set<string>>(() => new Set());
  const [flagBusyIds, setFlagBusyIds] = useState<Set<string>>(() => new Set());
  const [moderationNote, setModerationNote] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  // Calm notices (held for review, crisis support), separate from errors.
  const [notice, setNotice] = useState<string | null>(null);
  // Id of the post just published, for the confirmation and fade-in.
  const [sentId, setSentId] = useState<string | null>(null);

  useEffect(() => {
    if (!sentId) return;
    const t = window.setTimeout(() => setSentId(null), 4000);
    return () => window.clearTimeout(t);
  }, [sentId]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const pageCount = useRef(1);

  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);

  const guardRef = useRef({
    draftNonEmpty: false,
    submitting: false,
    feedRefreshing: false,
    loading: false,
    loadingOlder: false,
    anyLikeBusy: false,
    anyFlagBusy: false,
  });

  const trimmedDraft = useMemo(() => draft.trim(), [draft]);
  // A friendly early warning only. The server still makes the decision.
  const draftWarning = useMemo(() => findBlockedContent(draft), [draft]);

  const load = useCallback(async (opts?: { isRefresh?: boolean }) => {
    const isRefresh = Boolean(opts?.isRefresh);
    if (isRefresh) {
      setFeedRefreshing(true);
    } else {
      setLoading(true);
    }
    if (!isRefresh) {
      setError(null);
    }
    try {
      const data = await fetchPages<Message>(pageCount.current);
      setMessages(data.messages);
      setNextCursor(data.nextCursor);
    } catch {
      if (!isRefresh) {
        setError("Could not load the feed. Try again.");
      }
    } finally {
      setLoading(false);
      setFeedRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    setLikedIds(readIdSet(LS_KEY_LIKES));
    setFlaggedIds(readIdSet(LS_KEY_FLAGS));
  }, []);

  async function loadOlder() {
    if (!nextCursor || loadingOlder || feedRefreshing) return;
    setLoadingOlder(true);
    setError(null);
    try {
      const data = await fetchPage<Message>(nextCursor);
      setMessages((prev) => appendUnique(prev, data.messages));
      setNextCursor(data.nextCursor);
      pageCount.current += 1;
    } catch {
      setError("Could not load older whispers. Try again.");
    } finally {
      setLoadingOlder(false);
    }
  }

  guardRef.current = {
    draftNonEmpty: draft.length > 0,
    submitting,
    feedRefreshing,
    loading,
    loadingOlder,
    anyLikeBusy: likeBusyIds.size > 0,
    anyFlagBusy: flagBusyIds.size > 0,
  };

  useEffect(() => {
    const t = window.setInterval(() => {
      const g = guardRef.current;
      if (g.loading || g.submitting || g.feedRefreshing || g.loadingOlder) return;
      if (g.draftNonEmpty) return;
      if (g.anyLikeBusy || g.anyFlagBusy) return;
      void load({ isRefresh: true });
    }, 30_000);
    return () => window.clearInterval(t);
  }, [load]);

  const charCount = draft.length;
  const warnChars = charCount >= CHAR_WARN;
  const invalidLength = charCount > CHAR_CAP || trimmedDraft.length < 1;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const content = draft.trim();
    if (!content || submitting || invalidLength || charCount > CHAR_CAP) return;
    setSubmitting(true);
    setError(null);
    setNotice(null);
    setSentId(null);
    try {
      const res = await fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content }),
      });
      const data = await res.json();
      if (data.crisis) {
        setNotice(data.error);
        return;
      }
      if (data.pending) {
        setDraft("");
        setNotice("Thanks. Your whisper is waiting for a quick review before it appears.");
        return;
      }
      if (!res.ok) {
        setError(typeof data.error === "string" ? data.error : "Post failed");
        return;
      }
      const msg = data.message as Message;
      setDraft("");
      setSentId(msg.id);
      setMessages((prev) => [
        {
          ...msg,
          likes: typeof msg.likes === "number" ? msg.likes : 0,
        },
        ...prev,
      ]);
    } catch {
      setError("Network error. Try again.");
    } finally {
      setSubmitting(false);
    }
  }

  async function toggleLike(m: Message) {
    const id = m.id;
    if (likeBusyIds.has(id)) return;

    const wasLiked = likedIds.has(id);
    const nextLiked = !wasLiked;
    const prevLikeCount = m.likes;

    setLikeBusyIds((prev) => new Set(prev).add(id));

    setLikedIds((prev) => {
      const n = new Set(prev);
      if (nextLiked) n.add(id);
      else n.delete(id);
      writeIdSet(LS_KEY_LIKES, n);
      return n;
    });
    setMessages((prev) =>
      prev.map((msg) =>
        msg.id === id
          ? { ...msg, likes: Math.max(0, nextLiked ? msg.likes + 1 : msg.likes - 1) }
          : msg,
      ),
    );

    try {
      const res = await fetch(`/api/messages/${id}/like`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ liked: nextLiked }),
      });
      const data = (await res.json()) as { likes?: number; error?: string };
      if (!res.ok || typeof data.likes !== "number") throw new Error("fail");
      setMessages((prev) =>
        prev.map((msg) => (msg.id === id ? { ...msg, likes: data.likes ?? msg.likes } : msg)),
      );
    } catch {
      setLikedIds((prev) => {
        const n = new Set(prev);
        if (wasLiked) n.add(id);
        else n.delete(id);
        writeIdSet(LS_KEY_LIKES, n);
        return n;
      });
      setMessages((prev) =>
        prev.map((msg) => (msg.id === id ? { ...msg, likes: prevLikeCount } : msg)),
      );
      setError("Could not update like.");
    } finally {
      setLikeBusyIds((prev) => {
        const n = new Set(prev);
        n.delete(id);
        return n;
      });
    }
  }

  async function submitFlag(id: string) {
    if (flagBusyIds.has(id) || flaggedIds.has(id)) return;

    setFlagBusyIds((prev) => new Set(prev).add(id));
    try {
      const res = await fetch(`/api/messages/${id}/flag`, { method: "POST" });
      const data = (await res.json()) as { flags?: number; hidden?: boolean; error?: string };
      if (!res.ok) {
        setError(typeof data.error === "string" ? data.error : "Could not submit flag.");
        return;
      }

      setFlaggedIds((prev) => {
        const n = new Set(prev);
        n.add(id);
        writeIdSet(LS_KEY_FLAGS, n);
        return n;
      });

      if (data.hidden) {
        setMessages((prev) => prev.filter((msg) => msg.id !== id));
        setModerationNote("Thanks. This whisper was flagged.");
        window.setTimeout(() => setModerationNote(null), 6000);
      }
    } catch {
      setError("Could not submit flag.");
    } finally {
      setFlagBusyIds((prev) => {
        const n = new Set(prev);
        n.delete(id);
        return n;
      });
    }
  }

  async function removeMessage(id: string) {
    if (!confirm("Remove this post from the board?")) return;
    try {
      const res = await fetch(`/api/messages/${id}`, { method: "DELETE" });
      if (!res.ok && res.status !== 204) {
        setError("Could not remove message.");
        return;
      }
      setMessages((prev) => prev.filter((m) => m.id !== id));
    } catch {
      setError("Could not remove message.");
    }
  }

  const disablePost =
    submitting ||
    feedRefreshing ||
    loading ||
    !trimmedDraft ||
    invalidLength ||
    charCount > CHAR_CAP;

  const fieldRing =
    "focus-visible:border-cyan-400/60 focus-visible:outline-none focus-visible:shadow-[inset_0_0_0_1px_rgba(167,239,247,0.35),0_0_0_2px_rgba(109,212,237,0.28),0_0_26px_-4px_rgba(147,159,246,0.35)]";

  return (
    <div className="flex flex-1 flex-col gap-11">
      <div aria-live="polite" aria-atomic="true" className="sr-only">
        {submitting ? "Posting your message." : ""}
        {feedRefreshing && !loading ? "Refreshing messages." : ""}
      </div>

      <form
        onSubmit={handleSubmit}
        className="glass-panel flex flex-col gap-5 rounded-[1.375rem] p-6 sm:gap-[1.375rem] sm:p-8"
        noValidate
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <label
            htmlFor="content"
            className="text-[13px] font-medium tracking-wide text-neutral-200 sm:text-sm"
          >
            New whisper
          </label>
          <div className="flex flex-col items-end gap-1">
            <button
              type="button"
              onClick={() => void load({ isRefresh: true })}
              disabled={loading || submitting || feedRefreshing || loadingOlder}
              className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg border border-white/[0.165] bg-white/[0.05] px-3.5 py-2 font-mono text-[11px] text-cyan-100/92 transition-colors hover:border-white/25 hover:bg-white/[0.08] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300/58 focus-visible:ring-offset-2 focus-visible:ring-offset-[#050608] disabled:cursor-not-allowed disabled:opacity-[0.42]"
            >
              <span aria-hidden>{feedRefreshing ? "◌" : "↻"}</span>
              {feedRefreshing ? "Refreshing…" : "Refresh feed"}
            </button>
            <span className="hidden text-right font-mono text-[10px] text-neutral-600 sm:inline">
              Auto-refreshes every 30s
            </span>
          </div>
        </div>
        <div className="ghost-compose">
          <textarea
            id="content"
            name="content"
            aria-describedby="content-hint"
            rows={5}
            maxLength={CHAR_CAP}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Whisper something into the board…"
            className={`min-h-[10rem] w-full resize-y rounded-[1rem] border border-white/[0.138] bg-[rgba(4,6,10,0.48)] px-4 py-[1.0625rem] text-[15px] leading-relaxed text-neutral-100 shadow-[inset_0_2px_8px_rgba(0,0,0,0.28)] outline-none outline-offset-2 placeholder:text-neutral-500 active:border-white/22 sm:text-base ${fieldRing}`}
          />
        </div>
        <div className="h-1 overflow-hidden rounded-full bg-white/[0.07]" aria-hidden="true">
          <div
            className={`h-full rounded-full transition-[width] duration-200 ${warnChars ? "bg-amber-300" : "bg-linear-to-r from-cyan-300 to-violet-300"}`}
            style={{ width: `${Math.min(100, (charCount / CHAR_CAP) * 100)}%` }}
          />
        </div>
        <p
          id="content-hint"
          role="status"
          className={`text-[12px] leading-relaxed ${draftWarning ? "text-amber-200" : "text-neutral-500"}`}
        >
          {draftWarning ?? "Phone numbers, emails, addresses, and links are blocked."}
        </p>
        <div className="flex flex-wrap items-center gap-5 pt-1">
          <button
            type="submit"
            disabled={disablePost}
            className={`min-h-11 w-full rounded-xl px-7 py-3.5 sm:w-auto text-sm font-semibold outline-none outline-offset-2 transition-[transform,opacity,filter,shadow] hover:brightness-[1.04] motion-safe:hover:-translate-y-px motion-safe:active:translate-y-0 focus-visible:ring-2 focus-visible:ring-cyan-200/72 focus-visible:ring-offset-2 focus-visible:ring-offset-[#050608] sm:min-h-[44px] ${
              disablePost
                ? "cursor-not-allowed border border-neutral-700/55 bg-neutral-900/72 text-neutral-500 shadow-none saturate-[0.35] grayscale-[0.22] contrast-[0.95]"
                : "border border-white/15 bg-linear-to-br from-[#dcf7ff] via-[#71dcef] to-[#7ea5ff] text-[#081018] shadow-[0_14px_40px_-10px_rgba(34,188,226,0.35),inset_0_1px_0_rgba(255,255,255,0.65)] contrast-[1.02]"
            }`}
          >
            {submitting ? "Posting…" : "Post"}
          </button>
          <span
            className={`font-mono text-xs tabular-nums tracking-tight sm:text-[13px] ${warnChars ? "text-amber-200/[0.95]" : "text-neutral-500"}`}
            aria-live={warnChars ? "polite" : "off"}
          >
            {charCount} / {CHAR_CAP}
          </span>
          <span className="basis-full pt-2 text-center font-mono text-[10px] text-neutral-600 sm:hidden">
            Auto-refreshes every 30s
          </span>
        </div>
      </form>

      <div aria-live="polite" role="status">
        {sentId ? (
          <p className="whisper-in rounded-[1rem] border border-cyan-300/30 bg-cyan-950/30 px-5 py-3 text-center text-sm text-cyan-50">
            <span aria-hidden>👻 </span>Whisper sent.
          </p>
        ) : null}
        {notice ? (
          <p className="rounded-[1rem] border border-cyan-300/30 bg-cyan-950/30 px-5 py-[0.9375rem] text-sm leading-relaxed text-cyan-50">
            {notice}
          </p>
        ) : null}
      </div>

      <div aria-live="assertive" role="alert">
        {error ? (
          <p className="relative isolate overflow-hidden rounded-[1rem] border border-red-400/43 bg-linear-to-br from-[rgba(74,21,37,0.58)] via-[rgba(48,14,26,0.52)] to-[rgba(42,22,62,0.36)] px-5 py-[0.9375rem] text-sm text-red-100 shadow-[inset_0_1px_0_rgba(255,235,239,0.12),inset_0_-1px_0_rgba(10,8,14,0.35)] backdrop-blur-md">
            <span
              className="pointer-events-none absolute inset-x-[-12%] top-0 z-0 block h-[1px] bg-linear-to-r from-transparent via-[rgba(255,213,217,0.55)] to-transparent opacity-95"
              aria-hidden
            />
            <span className="relative z-[1]">{error}</span>
          </p>
        ) : null}
      </div>

      <section aria-label="Message feed" className="flex flex-col gap-7">
        <div className="flex flex-col gap-3 border-b border-white/[0.1] pb-3">
          <div className="flex items-end justify-between gap-3">
            <h2 className="font-mono text-[11px] font-medium uppercase tracking-[0.28em] text-violet-100/88">
              Live feed
            </h2>
          </div>
          {moderationNote ? (
            <p className="text-center font-mono text-[12px] leading-relaxed text-neutral-400">
              {moderationNote}
            </p>
          ) : null}
        </div>

        {loading ? (
          <div className="glass-panel rounded-[1.375rem] px-7 py-12 text-center sm:px-9">
            <p className="text-[15px] text-neutral-300">Summoning signals…</p>
          </div>
        ) : messages.length === 0 ? (
          <div className="glass-panel rounded-[1.375rem] px-8 py-14 text-center sm:px-11 sm:py-16">
            <div className="mx-auto max-w-[20rem]">
              <span
                aria-hidden="true"
                className="mb-7 inline-block bg-linear-to-br from-cyan-200/93 via-neutral-50/96 to-[#d4cbf7] bg-clip-text font-light text-xl text-transparent"
              >
                ◆
              </span>
              <p className="text-[17px] font-semibold tracking-[-0.015em] text-neutral-50">
                No whispers yet.
              </p>
              <p className="mt-3.5 leading-relaxed text-[14px] text-neutral-400 sm:text-neutral-400/95">
                Be the first ghost on the board.
              </p>
            </div>
          </div>
        ) : (
          <ul className="flex flex-col gap-[1.125rem] pb-2">
            {messages.map((m) => {
              const isLiked = likedIds.has(m.id);
              return (
                <li
                  key={m.id}
                  style={{ opacity: fadeOpacity(m.expiresAt, now) }}
                  className={`glass-panel rounded-[1.375rem] px-6 pb-6 pt-[1.35rem] sm:px-8 sm:pt-7 sm:pb-7 ${m.id === sentId ? "whisper-in" : ""}`}
                >
                  <p className="whitespace-pre-wrap text-[15px] leading-[1.65] text-neutral-50 sm:text-[15px]">
                    {m.content}
                  </p>
                  <div className="mt-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-t border-white/[0.098] pt-5">
                    <div className="flex min-w-0 flex-col gap-1.5 font-mono text-[11px] text-neutral-500 sm:flex-row sm:items-baseline sm:gap-x-3 sm:text-[12px]">
                      <span className="shrink-0 text-cyan-200/90" title="Time until expiry">
                        {formatTimeLeft(m.expiresAt, now)}
                      </span>
                      <span className="hidden text-neutral-600 sm:inline" aria-hidden>
                        ·
                      </span>
                      <span className="truncate tracking-tight text-neutral-500" title="Posted">
                        {formatPostedAt(m.createdAt)}
                      </span>
                    </div>
                    <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
                      {enableLikes ? (
                        <button
                          type="button"
                          disabled={likeBusyIds.has(m.id)}
                          onClick={() => void toggleLike(m)}
                          aria-label={isLiked ? "Unlike this whisper" : "Like this whisper"}
                          className={`inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-md border border-transparent px-2 py-1.5 font-mono text-[11px] tabular-nums outline-none transition-colors focus-visible:border-cyan-400/35 focus-visible:ring-2 focus-visible:ring-cyan-300/48 focus-visible:ring-offset-2 focus-visible:ring-offset-[#080910] disabled:cursor-not-allowed disabled:opacity-40 ${
                            isLiked
                              ? "text-cyan-100/92 hover:border-cyan-400/22"
                              : "text-cyan-400/75 hover:border-white/12 hover:text-cyan-200/88"
                          }`}
                        >
                          <span aria-hidden>{isLiked ? "♥" : "♡"}</span>
                          <span>{m.likes}</span>
                        </button>
                      ) : null}
                      {enableFlags ? (
                        <button
                          type="button"
                          disabled={flaggedIds.has(m.id) || flagBusyIds.has(m.id)}
                          onClick={() => void submitFlag(m.id)}
                          aria-label="Flag this whisper"
                          className={`min-h-11 min-w-11 rounded-md px-2 py-1.5 font-mono text-[12px] outline-none transition-colors focus-visible:ring-2 focus-visible:ring-violet-400/45 focus-visible:ring-offset-2 focus-visible:ring-offset-[#080910] disabled:cursor-default ${
                            flaggedIds.has(m.id)
                              ? "text-neutral-600"
                              : "text-violet-200/75 hover:text-violet-100/90"
                          }`}
                        >
                          <span aria-hidden>⚑</span>
                        </button>
                      ) : null}
                      {allowPublicDelete ? (
                        <button
                          type="button"
                          onClick={() => void removeMessage(m.id)}
                          className="min-h-11 shrink-0 rounded-md px-2 py-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-red-400/88 transition-colors hover:bg-red-950/42 hover:text-red-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400/58 focus-visible:ring-offset-2 focus-visible:ring-offset-[#080910]"
                        >
                          Remove
                        </button>
                      ) : null}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        {!loading && nextCursor ? (
          <button
            type="button"
            onClick={() => void loadOlder()}
            disabled={loadingOlder || feedRefreshing}
            className="self-center rounded-lg border border-white/[0.165] bg-white/[0.05] px-4 py-2.5 font-mono text-[12px] text-cyan-100/92 transition-colors hover:border-white/25 hover:bg-white/[0.08] focus-visible:ring-2 focus-visible:ring-cyan-300/58 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-[0.42]"
          >
            {loadingOlder ? "Loading…" : "Load older whispers"}
          </button>
        ) : null}
      </section>
    </div>
  );
}
