import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { GeistSans } from "geist/font/sans";
import type { Metadata } from "next";
import { AppHeader } from "@/components/app-header";
import "./globals.css";

const title = "Service Health Dashboard";
const description =
  "A morning check for operations leads: which service needs attention, what changed and what to check next.";

export const metadata: Metadata = {
  title: { default: title, template: `%s | ${title}` },
  description,
  openGraph: { title, description, type: "website" },
};

/** Vercel serves the analytics scripts, so they only exist on Vercel deployments. */
const onVercel = process.env.VERCEL === "1";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={GeistSans.variable}>
      <body>
        <a
          href="#main"
          className="btn-secondary sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-10"
        >
          Skip to content
        </a>
        <AppHeader />
        <main id="main" className="mx-auto max-w-6xl space-y-5 px-4 py-6 sm:px-6 sm:py-8">
          {children}
        </main>
        {onVercel && (
          <>
            <Analytics />
            <SpeedInsights />
          </>
        )}
      </body>
    </html>
  );
}
