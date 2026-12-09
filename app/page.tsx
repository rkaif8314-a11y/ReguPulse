import Link from "next/link";
import {
  ArrowUpRight,
  Check,
  FileCode2,
  Globe2,
  LockKeyhole,
  ShieldCheck,
  Terminal,
} from "lucide-react";
import { Navbar } from "@/components/navbar";
import { ScannerForm } from "@/components/scanner-form";
import { FileReviewTool } from "@/components/file-review-tool";
import { PRICING_PLANS } from "@/lib/pricing";

const globalChallenges = [
  {
    code: "01 / ACCESSIBILITY",
    title: "Silent form & navigation drop-offs",
    problem:
      "Unlabeled inputs, missing alt text, and disabled mobile zoom block customers and violate WCAG 2.2 AA standards.",
    solution:
      "Inspects 14 structural DOM rules and generates exact HTML/ARIA attributes to fix broken controls.",
  },
  {
    code: "02 / GLOBAL PRIVACY",
    title: "Cross-border consent & notice gaps",
    problem:
      "Small businesses face overlapping expectations across India's DPDP Act, EU GDPR, and US CCPA when trackers load unannounced.",
    solution:
      "Detects analytics pixels, consent platforms, privacy policies, refund terms, and contact links in one pass.",
  },
  {
    code: "03 / TRANSPORT SECURITY",
    title: "Missing server headers & mixed content",
    problem:
      "Most site builders ship without HSTS, CSP, or frame protections, leaving forms exposed to clickjacking and script injection.",
    solution:
      "Audits live HTTP response headers and outputs copy-pasteable configs for Next.js, WordPress, and static hosts.",
  },
  {
    code: "04 / REMEDIATION",
    title: "Audits that diagnose without fixing",
    problem:
      "Generic checklists tell owners what is wrong without showing the exact code change needed to resolve it.",
    solution:
      "Includes a deterministic code rewriter that patches HTML, CSS, JS, and Markdown files with a downloadable unified diff.",
  },
];

const businessWorkflows = [
  {
    icon: Globe2,
    title: "Client-ready audit briefs",
    body: "Run a 30-point review in seconds, copy a formatted client brief with estimated fix times, and export a clean PDF report.",
  },
  {
    icon: Terminal,
    title: "Automated source-code patching",
    body: "Upload client HTML, CSS, JS, or TS files to automatically fix accessibility, security, and metadata issues with a full diff.",
  },
  {
    icon: ShieldCheck,
    title: "Recurring checks & public proof",
    body: "Monitor up to 10 business websites on a weekly schedule and publish a shareable verification page for customers.",
  },
];

export default function LandingPage() {
  return (
    <main className="min-h-screen bg-[#F5F4EF] text-[#141619]">
      <Navbar />

      {/* Hero Section — Classic Editorial Layout, Zero Dot-Pill Badges */}
      <section className="border-b border-[#DDDAD0] bg-white px-4 py-14 sm:px-6 lg:py-20">
        <div className="mx-auto max-w-6xl">
          <div className="grid items-start gap-12 lg:grid-cols-[1.15fr_.85fr]">
            <div>
              <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-[#164E38]">
                Website Audit &amp; Code Remediation
              </p>
              <h1
                className="mt-4 max-w-2xl text-4xl font-normal leading-[1.06] tracking-tight text-[#141619] sm:text-5xl lg:text-[3.75rem]"
                style={{ fontFamily: "var(--font-serif), Georgia, serif" }}
              >
                Spot what breaks trust.{" "}
                <em className="text-[#164E38]">Ship the exact fix.</em>
              </h1>
              <p className="mt-5 max-w-xl text-sm leading-7 text-[#575B62] sm:text-base">
                A deterministic 30-point website review and code-rewriting
                workbench for small businesses, freelancers, and web studios.
                Audit accessibility, global privacy, security headers, and SEO
                with ready-to-paste patches.
              </p>

              <div className="mt-7">
                <ScannerForm />
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-[#ECEAE2] pt-5 text-xs text-[#575B62]">
                <span className="inline-flex items-center gap-1.5">
                  <Check className="h-3.5 w-3.5 text-[#164E38]" /> No signup
                  required
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Check className="h-3.5 w-3.5 text-[#164E38]" /> 100 launch
                  credits for first workspace
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <LockKeyhole className="h-3.5 w-3.5 text-[#164E38]" />{" "}
                  Private guest workspace
                </span>
              </div>
            </div>

            {/* Right-hand Sample Audit Ledger */}
            <aside className="rounded-md border border-[#DDDAD0] bg-[#FAF9F6] p-6">
              <div className="flex items-center justify-between border-b border-[#DDDAD0] pb-3">
                <div>
                  <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#575B62]">
                    Sample Audit Ledger
                  </span>
                  <p className="mt-0.5 font-mono text-xs font-medium text-[#141619]">
                    example-store.in
                  </p>
                </div>
                <div className="text-right tabular-nums">
                  <span
                    className="text-3xl font-normal text-[#164E38]"
                    style={{ fontFamily: "var(--font-serif), Georgia, serif" }}
                  >
                    82
                  </span>
                  <span className="font-mono text-xs text-[#575B62]">/100</span>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-4 gap-2 text-center">
                {[
                  { name: "Access.", value: 88 },
                  { name: "Privacy", value: 76 },
                  { name: "Security", value: 80 },
                  { name: "General", value: 84 },
                ].map((pillar) => (
                  <div
                    key={pillar.name}
                    className="rounded-sm border border-[#DDDAD0] bg-white px-2 py-2.5"
                  >
                    <b className="tabular-nums text-base text-[#141619]">
                      {pillar.value}
                    </b>
                    <small className="mt-0.5 block font-mono text-[10px] text-[#575B62]">
                      {pillar.name}
                    </small>
                  </div>
                ))}
              </div>

              <div className="mt-4 space-y-2">
                <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#575B62]">
                  Prioritized fix queue
                </p>
                {[
                  {
                    title: "Form control missing accessible label",
                    meta: "HIGH · ~15m fix",
                    tone: "bg-red-50 text-red-800 border-red-200",
                  },
                  {
                    title: "HSTS & X-Frame-Options headers absent",
                    meta: "MODERATE · ~5m patch",
                    tone: "bg-amber-50 text-amber-800 border-amber-200",
                  },
                  {
                    title: "Document lang & canonical URL verified",
                    meta: "PASSED",
                    tone: "bg-[#F1F5F2] text-[#164E38] border-[#C6DFCE]",
                  },
                ].map((row) => (
                  <div
                    key={row.title}
                    className="flex items-center justify-between gap-3 rounded-sm border border-[#DDDAD0] bg-white px-3 py-2.5"
                  >
                    <span className="text-xs text-[#141619]">{row.title}</span>
                    <span
                      className={`shrink-0 rounded-sm border px-2 py-0.5 font-mono text-[10px] font-semibold ${row.tone}`}
                    >
                      {row.meta}
                    </span>
                  </div>
                ))}
              </div>

              <div className="mt-4 rounded-sm bg-[#141619] p-3 font-mono text-[11px] leading-5 text-[#E4EFE7]">
                <span className="text-[#8FB99D]">
                  # Auto-generated Next.js / Apache patch
                </span>
                <br />
                X-Content-Type-Options: nosniff
                <br />
                Strict-Transport-Security: max-age=31536000
              </div>

              <p className="mt-3 font-mono text-[10px] text-[#8A8E96]">
                Illustrative ledger — run any public URL on the left for live
                results.
              </p>
            </aside>
          </div>
        </div>
      </section>

      {/* Global Web Review Challenges & Solutions */}
      <section
        id="coverage"
        className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-20"
      >
        <div className="flex flex-col justify-between gap-4 border-b border-[#DDDAD0] pb-6 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-[#164E38]">
              Built for real-world web reviews
            </p>
            <h2
              className="mt-2 text-3xl font-normal leading-tight text-[#141619] sm:text-4xl"
              style={{ fontFamily: "var(--font-serif), Georgia, serif" }}
            >
              Why small-business websites fail global checks — and how we fix
              them.
            </h2>
          </div>
          <p className="max-w-sm text-xs leading-6 text-[#575B62]">
            Every failed rule includes live page evidence, estimated fix time,
            verification steps, and stack-specific patches.
          </p>
        </div>

        <div className="mt-8 grid gap-4 md:grid-cols-2">
          {globalChallenges.map((item) => (
            <article
              key={item.code}
              className="rounded-md border border-[#DDDAD0] bg-white p-6"
            >
              <span className="font-mono text-[11px] font-semibold tracking-wider text-[#164E38]">
                {item.code}
              </span>
              <h3
                className="mt-3 text-xl font-medium text-[#141619]"
                style={{ fontFamily: "var(--font-serif), Georgia, serif" }}
              >
                {item.title}
              </h3>
              <p className="mt-2 text-xs leading-6 text-[#575B62]">
                <b className="text-[#141619]">Challenge:</b> {item.problem}
              </p>
              <p className="mt-2 border-t border-[#ECEAE2] pt-2 text-xs leading-6 text-[#141619]">
                <b className="text-[#164E38]">ReguPulse:</b> {item.solution}
              </p>
            </article>
          ))}
        </div>

        {/* Small Business & Freelancer Earnability Strip */}
        <div className="mt-8 rounded-md border border-[#DDDAD0] bg-white p-6 sm:p-8">
          <div className="flex flex-col justify-between gap-3 border-b border-[#ECEAE2] pb-5 sm:flex-row sm:items-end">
            <div>
              <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-[#164E38]">
                Small-business &amp; agency workflow
              </p>
              <h3
                className="mt-1.5 text-2xl font-normal text-[#141619]"
                style={{ fontFamily: "var(--font-serif), Georgia, serif" }}
              >
                Turn website audits into billable deliverables.
              </h3>
            </div>
            <Link
              href="/pricing"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#164E38] hover:underline"
            >
              View agency &amp; business plans{" "}
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="mt-6 grid gap-6 md:grid-cols-3">
            {businessWorkflows.map((wf) => (
              <div key={wf.title} className="flex gap-3">
                <wf.icon className="mt-0.5 h-5 w-5 shrink-0 text-[#164E38]" />
                <div>
                  <h4 className="text-sm font-semibold text-[#141619]">
                    {wf.title}
                  </h4>
                  <p className="mt-1.5 text-xs leading-6 text-[#575B62]">
                    {wf.body}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Source-File Inspector & Auto-Rewriter */}
      <section
        id="file-tool"
        className="border-y border-[#DDDAD0] bg-white px-4 py-16 sm:px-6 lg:py-20"
      >
        <div className="mx-auto max-w-6xl">
          <div className="mb-7 max-w-2xl">
            <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-[#164E38]">
              Automated code rewriter
            </p>
            <h2
              className="mt-2 text-3xl font-normal text-[#141619] sm:text-4xl"
              style={{ fontFamily: "var(--font-serif), Georgia, serif" }}
            >
              Inspect source files and download clean patches.
            </h2>
            <p className="mt-3 text-sm leading-7 text-[#575B62]">
              Upload HTML, CSS, JavaScript, TypeScript, JSON, or Markdown.
              ReguPulse identifies defects, rewrites fixable attributes and
              headers, and exports a patched file with a unified diff.
            </p>
          </div>
          <FileReviewTool />
        </div>
      </section>

      {/* Pricing Section */}
      <section
        id="pricing"
        className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-20"
      >
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-[#164E38]">
              Transparent INR pricing
            </p>
            <h2
              className="mt-2 text-3xl font-normal text-[#141619]"
              style={{ fontFamily: "var(--font-serif), Georgia, serif" }}
            >
              Start free. Scale with your client roster.
            </h2>
          </div>
          <Link
            href="/pricing"
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#164E38] hover:underline"
          >
            Compare all plans <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {[PRICING_PLANS.starter, PRICING_PLANS.growth, PRICING_PLANS.agency].map(
            (plan) => (
              <article
                key={plan.id}
                className={`rounded-md border bg-white p-6 ${
                  plan.highlighted
                    ? "border-[#164E38] ring-1 ring-[#164E38]"
                    : "border-[#DDDAD0]"
                }`}
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-semibold text-[#141619]">
                    {plan.name}
                  </h3>
                  {plan.highlighted && (
                    <span className="rounded-sm bg-[#164E38] px-2 py-0.5 font-mono text-[10px] font-semibold tracking-wider text-white">
                      POPULAR
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs text-[#575B62]">{plan.tagline}</p>
                <p className="mt-5 tabular-nums text-2xl font-bold text-[#141619]">
                  {plan.inrLabel}
                </p>
                <p className="mt-1 font-mono text-xs text-[#164E38]">
                  {plan.monthlyCredits.toLocaleString("en-IN")} credits / cycle
                </p>
                <ul className="mt-4 space-y-2 border-t border-[#ECEAE2] pt-4 text-xs text-[#575B62]">
                  {plan.features.slice(0, 3).map((feat) => (
                    <li key={feat} className="flex items-start gap-2">
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#164E38]" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </article>
            )
          )}
        </div>
      </section>

      <footer className="border-t border-[#DDDAD0] bg-[#ECEAE2] px-4 py-7 sm:px-6">
        <div className="mx-auto flex max-w-6xl flex-col justify-between gap-2 text-xs text-[#575B62] sm:flex-row">
          <span>© {new Date().getFullYear()} ReguPulse</span>
          <span>
            Automated technical screening &amp; code remediation. Not legal
            advice or formal certification.
          </span>
        </div>
      </footer>
    </main>
  );
}
