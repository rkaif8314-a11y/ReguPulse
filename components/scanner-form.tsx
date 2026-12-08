"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, CheckCircle2, Globe, Loader2, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const SCAN_STEPS = [
  "Validating domain and public network target",
  "Evaluating WCAG 2.2 accessibility and DOM structure",
  "Inspecting privacy notices, trackers, and security headers",
  "Auditing metadata, canonicals, and site identity",
  "Computing remediation effort and stack-specific patches",
];
const LOCAL_CREDITS_KEY = "regupulse.local.credits.v1";
const LOCAL_REPORTS_KEY = "regupulse.local.reports.v1";

export function ScannerForm() {
  const router = useRouter();
  const [url, setUrl] = useState("");
  const [isScanning, setIsScanning] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [credits, setCredits] = useState<number | null>(null);
  const [cloud, setCloud] = useState(false);

  useEffect(() => {
    fetch("/api/workspace", { cache: "no-store" })
      .then((r) => r.json())
      .then((data) => {
        if (data.mode === "cloud") {
          setCloud(true);
          setCredits(Number(data.creditsRemaining ?? 0));
        } else {
          const saved = localStorage.getItem(LOCAL_CREDITS_KEY);
          const initial = saved === null ? 50 : Math.max(0, Number(saved) || 0);
          if (saved === null) localStorage.setItem(LOCAL_CREDITS_KEY, String(initial));
          setCredits(initial);
        }
      })
      .catch(() => setCredits(50));
  }, []);

  useEffect(() => {
    if (!isScanning) {
      setStepIndex(0);
      return;
    }
    const timer = setInterval(
      () => setStepIndex((prev) => Math.min(prev + 1, SCAN_STEPS.length - 1)),
      1900
    );
    return () => clearInterval(timer);
  }, [isScanning]);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (!url.trim()) {
      setError("Enter a public website URL, for example https://example.com.");
      return;
    }
    if (credits !== null && credits < 1 && !cloud) {
      setError("No preview credits left. Choose a plan to continue.");
      return;
    }
    setIsScanning(true);
    try {
      const response = await fetch("/api/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: url.trim() }),
      });
      const data = await response.json();
      if (!response.ok || !data.scanId) {
        throw new Error(data.error || "The website review failed.");
      }
      if (data.mode === "cloud") {
        setCredits(Number(data.creditsRemaining ?? 0));
      } else {
        const current = Number(localStorage.getItem(LOCAL_CREDITS_KEY) ?? 50);
        const nextCredits = Math.max(0, current - 1);
        localStorage.setItem(LOCAL_CREDITS_KEY, String(nextCredits));
        setCredits(nextCredits);
        const report = { id: data.scanId, ...data.result };
        const existing = JSON.parse(
          localStorage.getItem(LOCAL_REPORTS_KEY) || "[]"
        ) as Array<{ id: string }>;
        localStorage.setItem(
          LOCAL_REPORTS_KEY,
          JSON.stringify(
            [report, ...existing.filter((item) => item.id !== data.scanId)].slice(0, 30)
          )
        );
      }
      router.push(`/report/${data.scanId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to review the website.");
      setIsScanning(false);
    }
  }

  return (
    <div id="scanner" className="w-full">
      <form
        onSubmit={handleSubmit}
        className="flex flex-col gap-2 rounded-md border border-[#CBC7BC] bg-white p-1.5 shadow-sm sm:flex-row"
      >
        <div className="relative flex-1">
          <Globe className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#8A8E96]" />
          <Input
            type="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://yourbusiness.com"
            disabled={isScanning}
            required
            aria-label="Website URL to review"
            className="border-0 bg-transparent pl-9 font-mono text-sm text-[#141619] placeholder:text-[#8A8E96] focus-visible:ring-0"
          />
        </div>
        <Button
          type="submit"
          disabled={isScanning || (credits !== null && credits < 1 && !cloud)}
          className="rounded-sm bg-[#164E38] px-5 text-xs font-semibold text-white hover:bg-[#113D2B]"
        >
          {isScanning ? (
            <>
              <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> Auditing…
            </>
          ) : (
            <>
              Run 30-Point Audit <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
            </>
          )}
        </Button>
      </form>
      <div className="mt-2.5 flex flex-wrap justify-between gap-2 font-mono text-[11px] text-[#575B62]">
        <span>Public HTTPS sites · 30 checks · 1 credit per audit</span>
        <span className="tabular-nums">
          {credits === null ? "Checking credits…" : `${credits} credits available`}
          {cloud ? " · Cloud" : " · Local"}
        </span>
      </div>
      {isScanning && (
        <div className="mt-4 rounded-md border border-[#DDDAD0] bg-white p-4 text-left">
          <p className="mb-3 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#575B62]">
            Audit progress
          </p>
          <div className="space-y-2">
            {SCAN_STEPS.map((label, idx) => (
              <div
                key={label}
                className={`flex items-center gap-2.5 text-xs ${
                  idx < stepIndex
                    ? "text-[#164E38]"
                    : idx === stepIndex
                    ? "font-semibold text-[#141619]"
                    : "text-[#8A8E96]"
                }`}
              >
                {idx < stepIndex ? (
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#164E38]" />
                ) : idx === stepIndex ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[#164E38]" />
                ) : (
                  <span className="h-1.5 w-1.5 bg-[#CBC7BC]" />
                )}
                <span>{label}</span>
              </div>
            ))}
          </div>
        </div>
      )}
      {error && (
        <div
          role="alert"
          className="mt-3 flex items-center gap-2 rounded-sm border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800"
        >
          <ShieldAlert className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
    </div>
  );
}
