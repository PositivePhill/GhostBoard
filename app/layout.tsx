import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import "./board.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

function siteOrigin(): URL {
  const raw =
    process.env.NEXT_PUBLIC_SITE_URL ??
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3000");
  const trimmed = raw.replace(/\/$/, "");
  try {
    return new URL(trimmed.startsWith("http") ? trimmed : `https://${trimmed}`);
  } catch {
    return new URL("http://localhost:3000");
  }
}

const origin = siteOrigin().toString().replace(/\/$/, "");
const ghostboardOgImage = `${origin}/og/ghostboard-card.png`;

export const metadata: Metadata = {
  metadataBase: siteOrigin(),
  icons: {
    icon: "/favicon.webp",
    shortcut: "/favicon.webp",
    apple: "/favicon.webp",
  },
  title: "GhostBoard",
  description: "Anonymous thoughts that vanish after 24 hours — Possum Lux ghost board.",
  openGraph: {
    url: origin,
    title: "GhostBoard",
    description: "Anonymous thoughts that vanish after 24 hours — Possum Lux ghost board.",
    type: "website",
    images: [
      {
        url: ghostboardOgImage,
        width: 1200,
        height: 630,
        alt: "GhostBoard — anonymous thoughts that vanish after 24 hours",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "GhostBoard",
    description: "Anonymous thoughts that vanish after 24 hours — Possum Lux ghost board.",
    images: [ghostboardOgImage],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="scroll-smooth">
      <body
        className={`${geistSans.variable} ${geistMono.variable} ghost-shell min-h-screen antialiased`}
      >
        <div className="relative z-10">{children}</div>
      </body>
    </html>
  );
}
