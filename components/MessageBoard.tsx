"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { fadeOpacity, formatAge, formatTimeLeft, remainingFraction } from "@/lib/countdown";
import { GhostMascot, GhostOutline } from "@/components/GhostIcon";
import { findBlockedContent } from "@/lib/prefilter";
import { findMood, MOODS, type Mood } from "@/lib/moods";
import { appendUnique, fetchPage, fetchPages } from "@/lib/feedClient";

type Message = {
  id: string;
  content: string;
  mood?: string | null;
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
  const [mood, setMood] = useState<Mood["id"] | null>(null);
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
  // The post the reader just liked, so only that heart bursts (never on page load).
  const [burstId, setBurstId] = useState<string | null>(null);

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
        body: JSON.stringify({ content, mood }),
      });
      const data = await res.json();
      if (data.crisis) {
        setNotice(data.error);
        return;
      }
      if (data.pending) {
        setDraft("");
        setMood(null);
        setNotice("Thanks. Your whisper is waiting for a quick review before it appears.");
        return;
      }
      if (!res.ok) {
        setError(typeof data.error === "string" ? data.error : "Post failed");
        return;
      }
      const msg = data.message as Message;
      setDraft("");
      setMood(null);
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

  return (
    <div className="flex flex-1 flex-col gap-6">
      <div aria-live="polite" aria-atomic="true" className="sr-only">
        {submitting ? "Posting your message." : ""}
        {feedRefreshing && !loading ? "Refreshing messages." : ""}
      </div>

      <form onSubmit={handleSubmit} className="gb-compose" noValidate>
        <div className="gb-compose-top">
          <span className="gb-live">Live</span>
          <button
            type="button"
            onClick={() => void load({ isRefresh: true })}
            disabled={loading || submitting || feedRefreshing || loadingOlder}
            title="The feed also refreshes every 30 seconds"
            className="gb-refresh"
          >
            <span aria-hidden>↻ </span>
            {feedRefreshing ? "Refreshing…" : "Refresh feed"}
          </button>
        </div>
        <div className="gb-field">
          <label htmlFor="content" className="sr-only">
            New whisper
          </label>
          <textarea
            id="content"
            name="content"
            aria-describedby="content-hint"
            rows={3}
            maxLength={CHAR_CAP}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Whisper something into the board…"
          />
          <div className={warnChars ? "gb-bar gb-bar-warn" : "gb-bar"} aria-hidden="true">
            <span style={{ width: `${Math.min(100, (charCount / CHAR_CAP) * 100)}%` }} />
          </div>
          <div className="gb-meta">
            <p
              id="content-hint"
              role="status"
              className={draftWarning ? "gb-meta-warn" : undefined}
            >
              {draftWarning ?? "No names, numbers, addresses, emails, or links"}
            </p>
            <span className="gb-count" aria-live={warnChars ? "polite" : "off"}>
              {charCount}/{CHAR_CAP}
            </span>
          </div>
        </div>
        <div className="gb-moods" role="group" aria-label="Mood (optional)">
          {MOODS.map((option) => (
            <button
              key={option.id}
              type="button"
              aria-pressed={mood === option.id}
              onClick={() => setMood(mood === option.id ? null : option.id)}
              className="gb-chip"
              style={{ "--mood": option.color } as React.CSSProperties}
            >
              <span aria-hidden>{option.emoji}</span>
              {option.label}
            </button>
          ))}
        </div>
        <div className="gb-post-wrap">
          {sentId ? (
            <span key={sentId} className="gb-flyer" aria-hidden="true">
              <GhostMascot />
            </span>
          ) : null}
          <button type="submit" disabled={disablePost} className="gb-post">
            {submitting ? "Posting…" : "Post"}
          </button>
        </div>
        <p className="gb-auto">Auto-refreshes every 30s</p>
      </form>

      <div aria-live="polite" role="status" className="empty:-mt-6">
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

      <div aria-live="assertive" role="alert" className="empty:-mt-6">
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

      <section aria-label="Message feed" className="flex flex-col gap-4">
        <h2 className="gb-feed-title">Live feed</h2>
        {moderationNote ? (
          <p className="text-center text-[13px] text-neutral-400">{moderationNote}</p>
        ) : null}

        {loading ? (
          <div className="gb-loader" role="status">
            <GhostMascot />
            <span className="gb-loader-shadow" aria-hidden="true" />
            <p>Summoning signals…</p>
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
          <ul className="gb-list">
            {messages.map((m) => {
              const isLiked = likedIds.has(m.id);
              const postMood = findMood(m.mood);
              return (
                <li
                  key={m.id}
                  style={
                    {
                      opacity: fadeOpacity(m.expiresAt, now),
                      "--mood": postMood?.color,
                    } as React.CSSProperties
                  }
                  className={`gb-card${postMood ? " gb-card-mood" : ""}${m.id === sentId ? " whisper-in" : ""}`}
                >
                  <div className="gb-card-row">
                    <div className="gb-card-body">
                      <p className="gb-content">{m.content}</p>
                      <p className="gb-posted" title={formatPostedAt(m.createdAt)}>
                        Posted {formatAge(m.createdAt, now)}
                        {postMood ? (
                          <span className="gb-mood-tag">
                            {" · "}
                            <span aria-hidden>{postMood.emoji} </span>
                            {postMood.label}
                          </span>
                        ) : null}
                      </p>
                    </div>
                    <div className="gb-actions">
                      <span className="gb-left" title="Time until expiry">
                        {formatTimeLeft(m.expiresAt, now)}
                      </span>
                      {enableLikes ? (
                        <button
                          type="button"
                          disabled={likeBusyIds.has(m.id)}
                          onClick={() => {
                            setBurstId(isLiked ? null : m.id);
                            void toggleLike(m);
                          }}
                          aria-label={isLiked ? "Unlike this whisper" : "Like this whisper"}
                          aria-pressed={isLiked}
                          className={
                            isLiked && burstId === m.id ? "gb-heart gb-heart-burst" : "gb-heart"
                          }
                        >
                          <svg viewBox="0 0 24 24" aria-hidden="true">
                            <path d="M12 20s-8-4.8-8-10.6A4.4 4.4 0 0 1 12 6.9a4.4 4.4 0 0 1 8 2.5C20 15.2 12 20 12 20z" />
                          </svg>
                          {m.likes}
                        </button>
                      ) : null}
                      {enableFlags ? (
                        <button
                          type="button"
                          disabled={flaggedIds.has(m.id) || flagBusyIds.has(m.id)}
                          onClick={() => void submitFlag(m.id)}
                          aria-label="Flag this whisper"
                          className="gb-icon-button"
                        >
                          <span aria-hidden>⚑</span>
                        </button>
                      ) : null}
                      {allowPublicDelete ? (
                        <button
                          type="button"
                          onClick={() => void removeMessage(m.id)}
                          className="gb-icon-button gb-remove"
                        >
                          Remove
                        </button>
                      ) : null}
                    </div>
                  </div>
                  <div className="gb-bar" aria-hidden="true">
                    <span
                      style={{
                        width: `${remainingFraction(m.createdAt, m.expiresAt, now) * 100}%`,
                      }}
                    />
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
            className="gb-older"
          >
            {loadingOlder ? "Loading…" : "Load older whispers"}
            <GhostOutline />
          </button>
        ) : null}
      </section>
    </div>
  );
}
