import Link from "next/link";
import { GhostMascot, GhostOutline } from "@/components/GhostIcon";
import { FooterShareButton } from "@/components/FooterShareButton";
import { MessageBoard } from "@/components/MessageBoard";
import { GhostSky } from "@/components/GhostSky";

export default function Home() {
  const allowPublicDelete = process.env.NEXT_PUBLIC_ALLOW_PUBLIC_DELETE === "true";
  const enableLikes = process.env.NEXT_PUBLIC_ENABLE_LIKES !== "false";
  const enableFlags = process.env.NEXT_PUBLIC_ENABLE_FLAGS === "true";

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-2xl flex-col px-4 py-12 sm:px-6 sm:py-14">
      <GhostSky />
      <header className="gb-header">
        <p className="gb-pill">
          <GhostOutline />
          ANONYMOUS · 24H EXPIRY
        </p>
        <h1 className="gb-title">
          <span className="gb-title-text">GhostBoard</span>
          <GhostMascot />
        </h1>
        <p className="gb-tagline">Anonymous thoughts that vanish after 24 hours.</p>
        <p className="gb-subline">18+ only · Moderation is best effort</p>
      </header>

      <MessageBoard
        allowPublicDelete={allowPublicDelete}
        enableLikes={enableLikes}
        enableFlags={enableFlags}
      />

      <footer className="mt-16 flex flex-col items-center gap-4 pb-8 text-center">
        <FooterShareButton />
        <Link
          href="/rules"
          className="font-mono text-[11px] text-neutral-400 underline underline-offset-2 hover:text-cyan-200"
        >
          House rules and reporting
        </Link>
        <Link
          href="/privacy"
          className="font-mono text-[11px] text-neutral-400 underline underline-offset-2 hover:text-cyan-200"
        >
          Privacy
        </Link>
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
