import type { Metadata } from "next";
import Link from "next/link";

const CONTACT_EMAIL = "phillip@possummatternstudios.com";

export const metadata: Metadata = {
  title: "GhostBoard privacy",
  description: "What GhostBoard stores, who processes it, and how long it is kept.",
};

const link = "text-cyan-200 underline underline-offset-2 hover:text-cyan-100";
const heading = "text-lg font-semibold text-neutral-50";

export default function PrivacyPage() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-2xl flex-col gap-8 px-4 py-12 text-[15px] leading-relaxed text-neutral-300 sm:px-6">
      <h1 className="text-2xl font-semibold text-neutral-50">Privacy</h1>
      <p>
        GhostBoard is run by Possum Mattern Studios for adults, 18 and over. There are no accounts
        and we do not ask for your name.
      </p>

      <section className="space-y-3">
        <h2 className={heading}>What is stored</h2>
        <p>
          Your post&apos;s text, its mood if you pick one, when it was posted and expires, and like
          and flag counts. Do not put personal information in a post.
        </p>
        <p>
          Your browser remembers which posts you liked or flagged. That list stays on your device,
          and clearing site data removes it. The site does not use advertising or analytics
          trackers.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className={heading}>IP addresses</h2>
        <p>
          Your IP address is held briefly in server memory to limit spam. It is not saved with your
          post. Our hosting provider, Vercel, handles requests and may keep its own logs, which can
          include IP addresses.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className={heading}>Who else processes it</h2>
        <p>
          Vercel hosts the site, Neon hosts the database, and post text is sent to OpenAI&apos;s
          moderation service before publishing. Each has its own retention rules.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className={heading}>How long it is kept</h2>
        <p>
          Posts are hidden after 24 hours and then deleted by a scheduled cleanup. A post may be
          kept longer, out of public view, if there is a legal reason or a serious report. Backups
          and provider logs can last longer than the post. Others may copy or screenshot what you
          post.
        </p>
        <p>We may share information when the law requires it.</p>
      </section>

      <section className="space-y-3">
        <h2 className={heading}>Questions and requests</h2>
        <p>
          Email{" "}
          <a href={`mailto:${CONTACT_EMAIL}?subject=GhostBoard%20privacy`} className={link}>
            {CONTACT_EMAIL}
          </a>
          . If you write to us, we receive your email address and message. Because posts carry no
          identity, we may not be able to tell which ones are yours.
        </p>
      </section>

      <p className="text-neutral-400">Last updated 28 November 2026.</p>
      <Link href="/" className={link}>
        Back to the board
      </Link>
    </main>
  );
}
