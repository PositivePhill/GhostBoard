"use client";

import { useState } from "react";

type AdminMessage = {
  id: string;
  content: string;
  likes: number;
  flags: number;
  pending: boolean;
  legalHold: boolean;
  createdAt: string;
  expiresAt: string;
};

type Feed = {
  messages: AdminMessage[];
  pendingCount: number;
  threshold: number;
  limit: number;
};

const button =
  "rounded-lg border border-white/15 bg-white/[0.05] px-3.5 py-2 font-mono text-[12px] text-cyan-100 hover:bg-white/[0.09] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300/60 disabled:cursor-not-allowed disabled:opacity-40";

export function AdminPanel() {
  // Held in memory only, so a reload or Lock forgets it.
  const [token, setToken] = useState("");
  const [feed, setFeed] = useState<Feed | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function call(path: string, method = "GET", body?: object): Promise<Response | null> {
    const res = await fetch(path, {
      method,
      headers: { "x-admin-token": token },
      body: body && JSON.stringify(body),
    });
    if (res.ok) return res;
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    setError(data.error ?? "Request failed.");
    return null;
  }

  async function run(task: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await task();
    } catch {
      setError("Network error. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function load() {
    const res = await call("/api/admin/messages");
    if (res) setFeed((await res.json()) as Feed);
  }

  function remove(id: string) {
    if (!confirm("Delete this post? This cannot be undone.")) return;
    void run(async () => {
      if (await call(`/api/messages/${id}`, "DELETE")) await load();
    });
  }

  function keep(id: string) {
    void run(async () => {
      if (await call(`/api/admin/messages/${id}/keep`, "POST")) await load();
    });
  }

  function approve(id: string) {
    void run(async () => {
      if (await call(`/api/admin/messages/${id}/approve`, "POST")) await load();
    });
  }

  function setHold(id: string, hold: boolean) {
    const question = hold
      ? "Put this post on legal hold? It leaves the public feed and will not be deleted."
      : "Release the hold? If the post has expired, it will be deleted soon.";
    if (!confirm(question)) return;
    void run(async () => {
      if (await call(`/api/admin/messages/${id}/hold`, "POST", { hold })) await load();
    });
  }

  function lock() {
    setToken("");
    setFeed(null);
    setError(null);
  }

  return (
    <div className="flex flex-col gap-5">
      {error ? (
        <p
          role="alert"
          className="rounded-xl border border-red-400/40 bg-red-950/40 px-4 py-3 text-sm text-red-100"
        >
          {error}
        </p>
      ) : null}

      {feed === null ? (
        <form
          className="glass-panel flex flex-col gap-4 rounded-[1.375rem] p-6"
          onSubmit={(e) => {
            e.preventDefault();
            void run(load);
          }}
        >
          <label htmlFor="admin-token" className="text-sm text-neutral-200">
            Admin token
          </label>
          <input
            id="admin-token"
            type="password"
            autoComplete="off"
            value={token}
            onChange={(e) => setToken(e.target.value)}
            className="rounded-lg border border-white/15 bg-black/40 px-3 py-2 text-neutral-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300/60"
          />
          <button type="submit" disabled={busy || !token} className={`${button} self-start`}>
            {busy ? "Checking…" : "Open"}
          </button>
        </form>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" disabled={busy} onClick={() => void run(load)} className={button}>
              Refresh
            </button>
            <button type="button" onClick={lock} className={button}>
              Lock
            </button>
            <span className="font-mono text-[11px] text-neutral-500">
              {feed.messages.length} posts
              {feed.messages.length >= feed.limit
                ? " (list is capped, held and flagged posts first)"
                : ""}
            </span>
          </div>

          {feed.pendingCount > 0 ? (
            <p
              role="status"
              className="rounded-xl border border-amber-300/40 bg-amber-950/40 px-4 py-3 text-sm text-amber-100"
            >
              {feed.pendingCount} {feed.pendingCount === 1 ? "post" : "posts"} waiting for review.
              Held posts expire like any other.
            </p>
          ) : null}

          {feed.messages.length === 0 ? (
            <p className="text-sm text-neutral-400">No current posts.</p>
          ) : (
            <ul className="flex flex-col gap-4">
              {feed.messages.map((m) => (
                <li key={m.id} className="glass-panel flex flex-col gap-3 rounded-[1.375rem] p-5">
                  <p className="whitespace-pre-wrap break-words text-[15px] text-neutral-50">
                    {m.content}
                  </p>
                  <p className="font-mono text-[11px] text-neutral-400">
                    {m.legalHold ? (
                      <span className="text-violet-200">LEGAL HOLD · hidden and preserved · </span>
                    ) : null}
                    {m.pending ? <span className="text-amber-200">held for review · </span> : null}
                    <span className={m.flags > 0 ? "text-amber-200" : undefined}>
                      {m.flags} flags{m.flags >= feed.threshold ? " · hidden from feed" : ""}
                    </span>
                    {" · "}
                    {m.likes} likes · posted {new Date(m.createdAt).toLocaleString()} · expires{" "}
                    {new Date(m.expiresAt).toLocaleString()}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {m.pending && !m.legalHold ? (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => approve(m.id)}
                        className={button}
                      >
                        Approve
                      </button>
                    ) : null}
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setHold(m.id, !m.legalHold)}
                      className={button}
                    >
                      {m.legalHold ? "Release hold" : "Legal hold"}
                    </button>
                    <button
                      type="button"
                      disabled={busy || m.legalHold}
                      onClick={() => remove(m.id)}
                      className={`${button} text-red-300`}
                    >
                      Delete
                    </button>
                    {m.flags > 0 && !m.legalHold ? (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => keep(m.id)}
                        className={button}
                      >
                        Keep (clear flags)
                      </button>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
