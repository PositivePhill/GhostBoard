import type { Metadata } from "next";
import Link from "next/link";

const REPORT_EMAIL = "phillip@possummatternstudios.com";

export const metadata: Metadata = {
  title: "GhostBoard house rules",
  description: "What is not allowed on GhostBoard, and how to report a post.",
};

const rules = [
  "No threats, harassment, bullying, or hate speech.",
  "No private information about anyone, including full names, addresses, or phone numbers.",
  "No sexual content involving minors. No intimate images or links to them without consent.",
  "Nothing illegal, and no instructions for causing harm.",
  "No spam, scams, or advertising.",
  "No impersonating real people.",
];

const link = "text-cyan-200 underline underline-offset-2 hover:text-cyan-100";

export default function RulesPage() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-2xl flex-col gap-8 px-4 py-12 text-[15px] leading-relaxed text-neutral-300 sm:px-6">
      <h1 className="text-2xl font-semibold text-neutral-50">House rules</h1>
      <p>
        GhostBoard is for adults, 18 and over. Keep it human. Posts that break these rules may be
        removed without notice.
      </p>
      <ul className="list-disc space-y-2 pl-5">
        {rules.map((rule) => (
          <li key={rule}>{rule}</li>
        ))}
      </ul>
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-neutral-50">How posts are checked</h2>
        <p>
          Posts containing contact details, street addresses, or links are blocked. Other text is
          sent to OpenAI&apos;s moderation service before publishing. Some posts are rejected, and
          some are held until a person reviews them. A held post may expire before anyone gets to
          it.
        </p>
        <p>
          Moderation is best effort. It will miss things and sometimes get them wrong. GhostBoard
          has no accounts and does not offer to reveal who wrote a post.
        </p>
        <p>Struggling? In the US, call or text 988 (Suicide &amp; Crisis Lifeline), any time.</p>
      </section>
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-neutral-50">Report a post</h2>
        <p>
          Email{" "}
          <a href={`mailto:${REPORT_EMAIL}?subject=GhostBoard%20report`} className={link}>
            {REPORT_EMAIL}
          </a>
          . Include the words of the post, the date and time shown on it, and why you are reporting
          it.
        </p>
        <p>
          If someone is in immediate danger, contact your local emergency services first. GhostBoard
          is not monitored around the clock.
        </p>
      </section>
      <p className="text-neutral-400">
        Posts are hidden after 24 hours. A post may be kept longer, out of public view, if there is
        a legal reason or a serious report. Do not post anything you would not want others to copy
        or screenshot.
      </p>
      <Link href="/" className={link}>
        Back to the board
      </Link>
    </main>
  );
}
