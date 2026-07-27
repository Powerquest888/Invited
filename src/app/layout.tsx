import type { Metadata } from "next";
import { Fraunces, IBM_Plex_Mono, Public_Sans } from "next/font/google";
import Link from "next/link";
import "./globals.css";

const fraunces = Fraunces({
  variable: "--font-fraunces",
  subsets: ["latin"],
  display: "swap",
});

const publicSans = Public_Sans({
  variable: "--font-public-sans",
  subsets: ["latin"],
  display: "swap",
});

const plexMono = IBM_Plex_Mono({
  variable: "--font-plex-mono",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Invited",
  description:
    "Event invitations and RSVPs from a named host, with a hard deadline.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${fraunces.variable} ${publicSans.variable} ${plexMono.variable} h-full antialiased`}
    >
      <body className="bg-paper text-ink flex min-h-full flex-col font-sans">
        <header className="border-line border-b-[1.5px]">
          <div className="mx-auto flex w-full max-w-3xl items-baseline gap-3 px-5 py-4">
            <Link
              href="/"
              className="text-ink font-serif text-[26px] font-bold tracking-[-0.02em]"
            >
              Invited
            </Link>
            <span className="text-ink-soft font-mono text-[11px] tracking-[0.08em]">
              RSVP · BY THE DEADLINE
            </span>
          </div>
        </header>
        {children}
      </body>
    </html>
  );
}
