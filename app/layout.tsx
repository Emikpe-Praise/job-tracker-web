import "./globals.css";
import type { Metadata } from "next";
export const metadata: Metadata = {
  title: "Job Tracker — Eligibility first. Score second. Warning signs always.",
  description: "Paste any job posting: check eligibility, scam warning signs with evidence, match score, CV gaps and deadlines. Any job type.",
};
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
