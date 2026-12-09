"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileCode2,
  FileUp,
  Loader2,
  ShieldAlert,
} from "lucide-react";
import type { FileReviewResult } from "@/lib/types";

const LOCAL_CREDITS_KEY = "regupulse.local.credits.v1";
const LOCAL_REVIEWS_KEY = "regupulse.local.file-reviews.v1";

type ActiveTab = "findings" | "rewritten" | "diff";

export function FileReviewTool() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<FileReviewResult | null>(null);
  const [credits, setCredits] = useState<number | null>(null);
  const [activeTab, setActiveTab] = useState<ActiveTab>("findings");
  const [copiedCode, setCopiedCode] = useState(false);

  async function getCredits() {
    try {
      const response = await fetch("/api/workspace", { cache: "no-store" });
      const data = await response.json();
      if (data.mode === "cloud") setCredits(Number(data.creditsRemaining ?? 0));
      else setCredits(Number(localStorage.getItem(LOCAL_CREDITS_KEY) ?? 50));
    } catch {
      setCredits(50);
    }
  }

  useEffect(() => {
    getCredits();
  }, []);

  async function inspect() {
    if (!file) {
      setError("Choose a file before starting the inspection.");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setError("The file must be 2 MB or smaller.");
      return;
    }
    setLoading(true);
    setError("");
    setResult(null);
    setActiveTab("findings");
    try {
      const form = new FormData();
      form.append("file", file);
      const response = await fetch("/api/file-review", { method: "POST", body: form });
      const data = await response.json();
      if (!response.ok || !data.result) {
        throw new Error(data.error || "File inspection failed.");
      }
      const next = data.result as FileReviewResult;
      setResult(next);
      if (data.mode === "cloud") {
        setCredits(Number(data.creditsRemaining ?? 0));
      } else {
        const nextCredits = Math.max(
          0,
          Number(localStorage.getItem(LOCAL_CREDITS_KEY) ?? 50) - 5
        );
        localStorage.setItem(LOCAL_CREDITS_KEY, String(nextCredits));
        setCredits(nextCredits);
        const prior = JSON.parse(
          localStorage.getItem(LOCAL_REVIEWS_KEY) || "[]"
        ) as FileReviewResult[];
        localStorage.setItem(
          LOCAL_REVIEWS_KEY,
          JSON.stringify([next, ...prior].slice(0, 20))
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not inspect the file.");
    } finally {
      setLoading(false);
    }
  }

  function downloadNotes() {
    if (!result) return;
    const content = [
      `# File review: ${result.filename}`,
      `Score: ${result.score}/100`,
      `Created: ${result.created_at}`,
      "",
      result.summary,
      "",
      ...result.findings.flatMap((item, index) => [
        `## ${index + 1}. ${item.title}`,
        `Severity: ${item.severity} | Category: ${item.category} | Line: ${
          item.line ?? "Not applicable"
        }`,
        "",
        `Evidence: ${item.evidence}`,
        "",
        `Why it matters: ${item.why_it_matters}`,
        "",
        `Recommendation: ${item.recommendation}`,
        "",
        "How to verify:",
        ...item.verification_steps.map((step) => `- ${step}`),
        ...(item.suggested_rewrite
          ? ["", "Suggested rewrite:", "```", item.suggested_rewrite, "```"]
          : []),
        "",
      ]),
      "This static review is a set of deterministic checks, not a guarantee of full legal or security compliance.",
    ].join("\n");
    const blob = new Blob([content], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${result.filename}.review.md`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  function downloadPatchedFile() {
    if (!result?.rewritten_source) return;
    const blob = new Blob([result.rewritten_source], {
      type: "text/plain;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    const dotIdx = result.filename.lastIndexOf(".");
    const patchedName =
      dotIdx > 0
        ? `${result.filename.slice(0, dotIdx)}.patched${result.filename.slice(dotIdx)}`
        : `${result.filename}.patched`;
    anchor.download = patchedName;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  async function copyRewritten() {
    if (!result?.rewritten_source) return;
    try {
      await navigator.clipboard.writeText(result.rewritten_source);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      /* ignore */
    }
  }

  return (
    <div className="rounded-md border border-[#DDDAD0] bg-white p-5 sm:p-7">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
        <div>
          <div className="flex items-center gap-2 text-[#164E38]">
            <FileCode2 className="h-4 w-4" />
            <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em]">
              Source-file inspector &amp; auto-rewriter
            </span>
          </div>
          <h3
            className="mt-2 text-2xl font-medium text-[#141619]"
            style={{ fontFamily: "var(--font-serif), Georgia, serif" }}
          >
            Upload a file to audit and generate a patched version.
          </h3>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-[#575B62]">
            Supports HTML, CSS, JavaScript, TypeScript, JSON, Markdown, and TXT.
            ReguPulse runs deterministic checks, applies safe structural fixes, and
            outputs a clean diff you can copy or download.
          </p>
        </div>
        <div className="shrink-0 rounded-sm border border-[#DDDAD0] bg-[#FAF9F6] px-3.5 py-2 text-right">
          <span className="block font-mono text-[10px] font-semibold uppercase tracking-wider text-[#575B62]">
            Review cost
          </span>
          <b className="tabular-nums text-base text-[#141619]">5 credits</b>
        </div>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-[1fr_auto]">
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="flex min-h-16 items-center gap-3 rounded-sm border border-dashed border-[#CBC7BC] bg-[#FAF9F6] px-4 text-left transition hover:border-[#164E38] hover:bg-[#F1F5F2]"
        >
          <FileUp className="h-5 w-5 text-[#575B62]" />
          <span className="min-w-0">
            <b className="block truncate text-xs text-[#141619]">
              {file?.name || "Choose a source file to inspect"}
            </b>
            <small className="mt-0.5 block font-mono text-[11px] text-[#575B62]">
              Max 2 MB · HTML, CSS, JS, JSX, TS, TSX, JSON, MD, TXT
            </small>
          </span>
        </button>
        <input
          ref={inputRef}
          type="file"
          className="hidden"
          accept=".html,.htm,.css,.js,.jsx,.ts,.tsx,.json,.md,.txt,text/html,text/css,text/javascript,application/json,text/plain"
          onChange={(e) => setFile(e.target.files?.[0] || null)}
        />
        <button
          type="button"
          onClick={inspect}
          disabled={!file || loading || (credits !== null && credits < 5)}
          className="inline-flex min-h-12 items-center justify-center gap-2 rounded-sm bg-[#141619] px-5 text-xs font-semibold text-white transition hover:bg-[#164E38] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" /> Rewriting…
            </>
          ) : (
            <>
              Inspect &amp; Rewrite <ArrowRight className="h-3.5 w-3.5" />
            </>
          )}
        </button>
      </div>

      <div className="mt-2.5 flex items-center justify-between gap-2 font-mono text-[11px] text-[#575B62]">
        <span>Credits are deducted only after inspection completes.</span>
        <span className="tabular-nums">
          {credits === null ? "" : `${credits} credits`}
        </span>
      </div>

      {error && (
        <p
          role="alert"
          className="mt-3 flex items-center gap-2 rounded-sm border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800"
        >
          <ShieldAlert className="h-4 w-4" />
          {error}
        </p>
      )}

      {result && (
        <div className="mt-6 border-t border-[#DDDAD0] pt-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#575B62]">
                Inspection ledger · {result.file_type}
              </span>
              <h4 className="mt-1 text-base font-semibold text-[#141619]">
                {result.filename}
              </h4>
              <p className="mt-1 text-xs text-[#575B62]">{result.summary}</p>
            </div>
            <div className="flex flex-col items-end gap-1.5">
              <div className="tabular-nums">
                <b className="text-2xl text-[#164E38]">{result.score}</b>
                <span className="font-mono text-xs text-[#575B62]"> / 100</span>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={downloadNotes}
                  className="inline-flex items-center gap-1 rounded-sm border border-[#CBC7BC] bg-white px-2.5 py-1 text-xs font-medium text-[#141619] hover:bg-[#FAF9F6]"
                >
                  <Download className="h-3.5 w-3.5" /> Review (.md)
                </button>
                {result.rewritten_source && (
                  <button
                    onClick={downloadPatchedFile}
                    className="inline-flex items-center gap-1 rounded-sm bg-[#164E38] px-2.5 py-1 text-xs font-medium text-white hover:bg-[#113D2B]"
                  >
                    <Download className="h-3.5 w-3.5" /> Patched File
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap gap-1 border-b border-[#DDDAD0]">
            {(
              [
                { id: "findings", label: `Findings (${result.findings.length})` },
                {
                  id: "rewritten",
                  label: `Rewritten Code (${result.changes_applied?.length ?? 0} auto-fixes)`,
                },
                { id: "diff", label: "Unified Diff" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`border-b-2 px-3 py-2 text-xs font-medium transition ${
                  activeTab === tab.id
                    ? "border-[#164E38] text-[#141619]"
                    : "border-transparent text-[#575B62] hover:text-[#141619]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {activeTab === "findings" && (
            <div className="mt-4">
              {result.findings.length === 0 ? (
                <p className="flex items-center gap-2 rounded-sm border border-[#C6DFCE] bg-[#F1F5F2] p-4 text-xs text-[#123828]">
                  <CheckCircle2 className="h-4 w-4" />
                  No issues were found by these static checks. Manual review is still
                  recommended.
                </p>
              ) : (
                <div className="space-y-3">
                  {result.findings.map((item) => (
                    <article
                      key={item.id}
                      className="rounded-sm border border-[#DDDAD0] p-4"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-sm px-2 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                            item.severity === "HIGH" || item.severity === "CRITICAL"
                              ? "bg-red-50 text-red-800"
                              : item.severity === "MODERATE"
                              ? "bg-amber-50 text-amber-800"
                              : "bg-[#F5F4EF] text-[#575B62]"
                          }`}
                        >
                          {item.severity}
                        </span>
                        <span className="font-mono text-xs text-[#575B62]">
                          {item.category}
                          {item.line ? ` · line ${item.line}` : ""}
                        </span>
                      </div>
                      <h5 className="mt-2 text-sm font-semibold text-[#141619]">
                        {item.title}
                      </h5>
                      <p className="mt-1.5 text-sm leading-6 text-[#575B62]">
                        {item.why_it_matters}
                      </p>
                      <div className="mt-3 rounded-sm bg-[#FAF9F6] p-3">
                        <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#575B62]">
                          Evidence
                        </p>
                        <pre className="mt-1 whitespace-pre-wrap break-words font-mono text-xs text-[#141619]">
                          {item.evidence}
                        </pre>
                      </div>
                      <p className="mt-3 text-sm leading-6 text-[#141619]">
                        <b>Recommended change:</b> {item.recommendation}
                      </p>
                      <ol className="mt-2 list-decimal space-y-1 pl-4 text-xs leading-5 text-[#575B62]">
                        {item.verification_steps.map((step) => (
                          <li key={step}>{step}</li>
                        ))}
                      </ol>
                      {item.suggested_rewrite && (
                        <details className="mt-3">
                          <summary className="cursor-pointer text-xs font-semibold text-[#164E38]">
                            View snippet suggestion
                          </summary>
                          <pre className="mt-2 overflow-x-auto whitespace-pre-wrap rounded-sm bg-[#141619] p-3 font-mono text-xs leading-5 text-[#E4EFE7]">
                            {item.suggested_rewrite}
                          </pre>
                        </details>
                      )}
                    </article>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === "rewritten" && (
            <div className="mt-4 space-y-3">
              {result.changes_applied && result.changes_applied.length > 0 ? (
                <div className="rounded-sm border border-[#C6DFCE] bg-[#F1F5F2] p-3.5">
                  <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#123828]">
                    Automated transformations applied
                  </p>
                  <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-[#123828]">
                    {result.changes_applied.map((change) => (
                      <li key={change}>{change}</li>
                    ))}
                  </ul>
                </div>
              ) : (
                <p className="rounded-sm border border-[#DDDAD0] bg-[#FAF9F6] p-3 text-xs text-[#575B62]">
                  No automatic structural rewrites were required for this file.
                </p>
              )}
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={copyRewritten}
                  className="inline-flex items-center gap-1.5 rounded-sm border border-[#CBC7BC] bg-white px-3 py-1.5 text-xs font-medium text-[#141619] hover:bg-[#FAF9F6]"
                >
                  {copiedCode ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-[#164E38]" /> Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" /> Copy Rewritten Code
                    </>
                  )}
                </button>
              </div>
              <pre className="max-h-[420px] overflow-auto rounded-sm bg-[#141619] p-4 font-mono text-xs leading-5 text-[#E4EFE7]">
                {result.rewritten_source || "No output available."}
              </pre>
            </div>
          )}

          {activeTab === "diff" && (
            <div className="mt-4">
              {result.patch ? (
                <pre className="max-h-[420px] overflow-auto rounded-sm bg-[#141619] p-4 font-mono text-xs leading-5 text-[#D1D5DB]">
                  {result.patch.split("\n").map((line, i) => (
                    <span
                      key={i}
                      className={`block ${
                        line.startsWith("+") && !line.startsWith("+++")
                          ? "bg-emerald-950/60 text-emerald-300"
                          : line.startsWith("-") && !line.startsWith("---")
                          ? "bg-red-950/60 text-red-300"
                          : line.startsWith("@@")
                          ? "text-amber-300"
                          : ""
                      }`}
                    >
                      {line}
                    </span>
                  ))}
                </pre>
              ) : (
                <p className="rounded-sm border border-[#DDDAD0] bg-[#FAF9F6] p-4 text-xs text-[#575B62]">
                  No line-level changes were generated.
                </p>
              )}
            </div>
          )}

          <p className="mt-4 text-xs leading-5 text-[#575B62]">
            Automated rewrites apply deterministic rules and placeholder annotations.
            Review and test the patched file in your staging environment before
            deploying.
          </p>
        </div>
      )}
    </div>
  );
}
