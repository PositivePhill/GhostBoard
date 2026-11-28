import type { Metadata } from "next";
import { AdminPanel } from "@/components/AdminPanel";

export const metadata: Metadata = {
  title: "GhostBoard admin",
  robots: { index: false, follow: false },
};

export default function AdminPage() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-2xl flex-col gap-8 px-4 py-12 sm:px-6">
      <header className="flex items-center gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element -- tiny static mark */}
        <img src="/possum-mark.webp" alt="" width={40} height={40} />
        <h1 className="text-2xl font-semibold text-neutral-50">GhostBoard admin</h1>
      </header>
      <AdminPanel />
    </main>
  );
}
