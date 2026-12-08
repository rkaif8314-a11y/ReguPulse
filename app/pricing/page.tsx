import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, Check } from "lucide-react";
import { Navbar } from "@/components/navbar";
import { PRICING_PLANS } from "@/lib/pricing";
import { PricingActions } from "@/components/pricing-actions";

export const metadata: Metadata = {
  title: "Plans & pricing — ReguPulse",
  description:
    "Straightforward India-first plans for website audits and source-code rewriting.",
};

export default function PricingPage() {
  return (
    <main className="min-h-screen bg-[#F5F4EF] text-[#141619]">
      <Navbar />
      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:py-20">
        <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-[#164E38]">
          Simple India-first pricing
        </p>
        <h1
          className="mt-3 max-w-3xl text-4xl font-normal tracking-tight text-[#141619] sm:text-5xl"
          style={{ fontFamily: "var(--font-serif), Georgia, serif" }}
        >
          Useful website audits.{" "}
          <em className="text-[#164E38]">Fair monthly plans.</em>
        </h1>
        <p className="mt-4 max-w-2xl text-sm leading-7 text-[#575B62]">
          Start without creating an account. A 30-point website scan costs 1
          credit. The source-file inspector and automated code rewriter costs 5
          credits per file.
        </p>

        <div className="mt-7 rounded-md border border-[#C6DFCE] bg-[#F1F5F2] p-5 sm:flex sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-semibold text-[#123828]">
              Launch workspace bonus
            </p>
            <p className="mt-1 max-w-xl text-xs leading-6 text-[#164E38]">
              The first workspace created in a fresh database receives 100
              credits. Every subsequent workspace starts with 50 free credits.
            </p>
          </div>
          <Link
            href="/#scanner"
            className="mt-4 inline-flex items-center gap-1.5 rounded-sm bg-[#164E38] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#113D2B] sm:mt-0"
          >
            Start with free credits <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="mt-9 grid gap-4 md:grid-cols-3">
          {[PRICING_PLANS.starter, PRICING_PLANS.growth, PRICING_PLANS.agency].map(
            (plan) => (
              <article
                key={plan.id}
                className={`flex flex-col rounded-md border bg-white p-6 ${
                  plan.highlighted
                    ? "border-[#164E38] ring-1 ring-[#164E38]"
                    : "border-[#DDDAD0]"
                }`}
              >
                {plan.highlighted && (
                  <span className="mb-3 w-fit rounded-sm bg-[#164E38] px-2.5 py-0.5 font-mono text-[10px] font-semibold tracking-wider text-white">
                    POPULAR
                  </span>
                )}
                <h2 className="text-lg font-semibold text-[#141619]">
                  {plan.name}
                </h2>
                <p className="mt-1 text-xs text-[#575B62]">{plan.tagline}</p>
                <div className="mt-5 tabular-nums text-3xl font-bold tracking-tight text-[#141619]">
                  {plan.inrLabel}
                </div>
                <p className="mt-2 rounded-sm bg-[#F5F4EF] px-3 py-2 font-mono text-xs font-semibold text-[#141619]">
                  {plan.monthlyCredits.toLocaleString("en-IN")} credits / cycle
                </p>
                <ul className="mt-5 flex-1 space-y-3 text-xs leading-5 text-[#575B62]">
                  {plan.features.map((feature) => (
                    <li key={feature} className="flex items-start gap-2">
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#164E38]" />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
                <PricingActions
                  plan={plan.id}
                  name={plan.name}
                  featured={Boolean(plan.highlighted)}
                />
              </article>
            )
          )}
        </div>

        <div className="mt-10 grid gap-5 border-t border-[#DDDAD0] pt-7 sm:grid-cols-3">
          <div>
            <h3 className="text-sm font-semibold text-[#141619]">
              No account friction
            </h3>
            <p className="mt-2 text-xs leading-6 text-[#575B62]">
              A private browser workspace keeps your client reports separate
              without forcing login walls.
            </p>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-[#141619]">
              Transparent credit usage
            </h3>
            <p className="mt-2 text-xs leading-6 text-[#575B62]">
              1 credit per URL audit. 5 credits per file review &amp; rewrite.
              Failed scans never consume cloud credits.
            </p>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-[#141619]">
              India-ready checkout
            </h3>
            <p className="mt-2 text-xs leading-6 text-[#575B62]">
              Subscriptions use Razorpay in INR. Checkout activates as soon as
              plan IDs and webhook secrets are configured.
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}
