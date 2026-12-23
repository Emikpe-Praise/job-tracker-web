import "./globals.css";
import type { Metadata, Viewport } from "next";

export const metadata: Metadata = {
  title: "Job Tracker — Eligibility first. Warning signs always.",
  description: "Find real jobs, check eligibility and scam warning signs with evidence, then track every application. Any job type, free, no typing stress.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#edf3e6" },
    { media: "(prefers-color-scheme: dark)", color: "#0b120d" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
