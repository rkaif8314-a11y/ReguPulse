import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "ReguPulse — Free website and codebase reviews",
  description: "Free, open-source website and whole-project inspection for accessibility, privacy, security and code quality.",
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || "https://regupulse.vercel.app"),
  openGraph: {
    title: "ReguPulse — Free website and codebase reviews",
    description: "Inspect complete project source locally in your browser, or review a public website.",
    type: "website",
  },
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return <html lang="en"><body className="min-h-screen antialiased">{children}</body></html>;
}
