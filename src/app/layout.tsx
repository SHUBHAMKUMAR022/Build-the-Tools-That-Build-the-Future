import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "BlastRadius AI — Pre-Deployment Impact, Chaos Testing & Self-Healing Studio",
  description:
    "Obsidian-themed pre-deployment blast radius analyzer, adversarial chaos fuzzer, and self-healing code studio powered by Google Gemini.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-[#050507] text-[#F8FAFC] antialiased selection:bg-[#22D3EE]/25 selection:text-[#F8FAFC]">
        {children}
      </body>
    </html>
  );
}
