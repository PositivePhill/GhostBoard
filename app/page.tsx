import Link from "next/link";
import { FooterShareButton } from "@/components/FooterShareButton";
import { MessageBoard } from "@/components/MessageBoard";

export default function Home() {
  const allowPublicDelete = process.env.NEXT_PUBLIC_ALLOW_PUBLIC_DELETE === "true";
  const enableLikes = process.env.NEXT_PUBLIC_ENABLE_LIKES !== "false";
  const enableFlags = process.env.NEXT_PUBLIC_ENABLE_FLAGS === "true";

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-2xl flex-col px-4 py-12 sm:px-6 sm:py-14">
      <header className="mb-12 flex flex-col items-center text-center">
        <p className="mb-6 inline-flex font-mono text-[10px] font-medium uppercase tracking-[0.3em] text-cyan-300/90 ring-1 ring-cyan-400/35 ring-inset backdrop-blur-sm sm:text-[11px]">
          <span className="rounded-full px-4 py-1.5 text-center leading-snug sm:px-5">
            ANONYMOUS · 24H EXPIRY
          </span>
        </p>
        <h1 className="bg-linear-to-br from-[#fbfefd] via-[#cdeaef] to-[#7dd3f9] bg-clip-text font-sans text-4xl font-semibold tracking-[-0.02em] text-transparent drop-shadow-[0_2px_32px_rgba(56,212,239,0.12)] sm:text-5xl sm:tracking-[-0.025em]">
          GhostBoard
        </h1>
        <p className="mt-4 max-w-md text-[15px] leading-relaxed text-neutral-300 sm:text-[1.05rem] sm:leading-relaxed">
          Anonymous thoughts that vanish after 24 hours.
        </p>
        <p className="mt-3 max-w-lg text-[13px] leading-relaxed text-neutral-500 sm:text-sm">
          No accounts. No names. Keep it human.
        </p>
      </header>

      <MessageBoard
        allowPublicDelete={allowPublicDelete}
        enableLikes={enableLikes}
        enableFlags={enableFlags}
      />

      <footer className="mt-16 flex flex-col items-center gap-4 pb-8 text-center">
        <FooterShareButton />
        {/* Intentional <img> for a tiny static mark (not next/image). */}
        {/* eslint-disable-next-line @next/next/no-img-element -- brand asset; no optimization dep */}
        <img
          src="/possum-logo.webp"
          alt=""
          width={140}
          height={52}
          loading="lazy"
          decoding="async"
          aria-hidden="true"
          className="mx-auto object-contain"
        />
        <p className="font-mono text-[10px] text-neutral-500 sm:text-[11px]">
          Built by Possum Mattern Studios · ephemeral by design
        </p>
        <Link
          href="/admin"
          prefetch={false}
          aria-label="Admin login"
          title="Admin login"
          className="rounded-full p-1 opacity-60 transition-opacity hover:opacity-100 focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-cyan-400/50 focus-visible:outline-none"
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- tiny static mark */}
          <img src="/possum-mark.webp" alt="" width={32} height={32} loading="lazy" />
        </Link>
      </footer>
    </main>
  );
}

/*
 *      .-.
 *    _( o o )_      boo.
 *      |  O  |      GhostBoard: gone in 24 hours.
 *      |     |
 *      '^^^^^'
 */
