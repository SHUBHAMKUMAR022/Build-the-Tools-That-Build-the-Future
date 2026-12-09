import type { Metadata } from "next";
import { JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-sans",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "BlastRadius AI — Pre-Deployment Impact, Chaos Testing & Self-Healing Studio",
  description:
    "Catch breaking changes, security flaws, and edge-case bugs before you deploy.",
};

/**
 * Root Next.js App Router layout configuring fonts and dark slate shell.
 */
export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>): React.ReactElement {
  return (
    <html
      lang="en"
      className={`dark ${plusJakartaSans.variable} ${jetbrainsMono.variable}`}
    >
      <body className="min-h-screen bg-[#080A0F] font-sans text-[#F8FAFC] antialiased selection:bg-sky-400/25 selection:text-[#F8FAFC]">
        {children}
      </body>
    </html>
  );
}
