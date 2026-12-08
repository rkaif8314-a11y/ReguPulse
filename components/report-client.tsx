"use client";

import { useMemo, useState } from "react";
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  ClipboardList,
  Clock,
  Copy,
  Download,
  Printer,
  ShieldAlert,
} from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ScoreGauge } from "@/components/score-gauge";
import type { ComplianceIssue, CompliancePillar, ScanResult } from "@/lib/types";
import { formatDate } from "@/lib/utils";

type Report = ScanResult & { id: string };

function severityVariant(severity: ComplianceIssue["severity"]) {
  if (severity === "CRITICAL") return "critical";
  if (severity === "HIGH") return "high";
  if (severity === "MODERATE") return "moderate";
  return "low";
}

const pillarLabels: Record<CompliancePillar, string> = {
  ACCESSIBILITY: "Accessibility",
  PRIVACY: "Privacy",
  SECURITY: "Security",
  GENERAL: "General quality",
};

export function ReportClient({ scan }: { scan: Report }) {
  const [activePillar, setActivePillar] = useState<"ALL" | CompliancePillar>("ALL");
  const [copied, setCopied] = useState<string | null>(null);
  const filteredIssues = useMemo(
    () =>
      activePillar === "ALL"
        ? scan.issues
        : scan.issues.filter((item) => item.pillar === activePillar),
    [activePillar, scan.issues]
  );
  const totalIssues = scan.issues.length;
  const notApplicableChecks = scan.not_applicable_checks ?? [];
  const notAssessedChecks = scan.not_assessed_checks ?? [];
  const coverage = scan.scan_coverage;
  const availableRules = scan.total_rules_available ?? coverage?.checks_available ?? scan.total_rules_checked;
  const critical = scan.issues.filter((item) => item.severity === "CRITICAL").length;
  const high = scan.issues.filter((item) => item.severity === "HIGH").length;
  const techItems = [
    ...scan.detected_tech.analytics,
    ...scan.detected_tech.consent_platforms,
    ...scan.detected_tech.cms_or_framework,
  ];
  const totalMinutes =
    scan.remediation_summary?.total_estimated_minutes ??
    scan.issues.length * 10;
  const quickWins =
    scan.remediation_summary?.quick_wins_count ??
    scan.issues.filter((i) => (i.estimated_minutes ?? 10) <= 10).length;

  async function copy(text: string, key: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(key);
      window.setTimeout(() => setCopied(null), 1600);
    } catch {
      setCopied("copy-error");
    }
  }

  function copyClientBrief() {
    const topIssues = scan.issues
      .slice(0, 5)
      .map(
        (item, idx) =>
          `${idx + 1}. [${item.severity}] ${item.title} (~${item.estimated_minutes ?? 10} min)`
      )
      .join("\n");
    const brief = [
      `Website Audit Brief: ${scan.normalized_domain}`,
      `Date: ${formatDate(scan.created_at)}`,
      `Provisional Snapshot Score: ${scan.overall_score}/100 (${scan.risk_level} band)`,
      `Evidence Coverage: ${scan.scan_coverage?.coverage_percent ?? "legacy report"}% · assessed checks only`,
      `Breakdown: Accessibility ${scan.accessibility_score} | Privacy ${scan.privacy_score} | Security ${scan.security_score} | General ${scan.general_score}`,
      `Findings: ${totalIssues} (${critical} Critical, ${high} High) · Estimated fix time: ~${totalMinutes} min (${quickWins} quick wins)`,
      "",
      "Priority Fixes:",
      topIssues || "No critical or high findings detected by the checks that could be assessed.",
    ].join("\n");
    copy(brief, "client-brief");
  }

  function downloadJson() {
    const blob = new Blob([JSON.stringify(scan, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${scan.normalized_domain}-regupulse-report.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  return (
    <main className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#575B62] hover:text-[#141619]"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Open workspace
        </Link>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={copyClientBrief}
            className="rounded-sm border-[#CBC7BC] bg-white"
          >
            {copied === "client-brief" ? (
              <>
                <Check className="mr-1.5 h-3.5 w-3.5 text-[#164E38]" /> Brief Copied
              </>
            ) : (
              <>
                <ClipboardList className="mr-1.5 h-3.5 w-3.5" /> Copy Client Brief
              </>
            )}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={downloadJson}
            className="rounded-sm border-[#CBC7BC] bg-white"
          >
            <Download className="mr-1.5 h-3.5 w-3.5" /> Export JSON
          </Button>
          <Button
            size="sm"
            onClick={() => window.print()}
            className="rounded-sm bg-[#164E38] text-white hover:bg-[#113D2B]"
          >
            <Printer className="mr-1.5 h-3.5 w-3.5" /> Print / PDF
          </Button>
        </div>
      </div>

      <header className="border-b border-[#DDDAD0] pb-5">
        <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-[#575B62]">
          Website audit report · {formatDate(scan.created_at)}
        </p>
        <h1
          className="mt-2 break-words text-3xl font-medium text-[#141619] sm:text-4xl"
          style={{ fontFamily: "var(--font-serif), Georgia, serif" }}
        >
          {scan.normalized_domain}
        </h1>
        <p className="mt-2 break-all font-mono text-xs text-[#575B62]">
          {scan.target_url}
        </p>
        <p className="mt-3 max-w-3xl text-sm leading-6 text-[#575B62]">
          Deterministic inspection of one public page snapshot across accessibility,
          privacy signals, security headers, and technical site quality. Coverage and
          unassessed checks are disclosed below.
        </p>
      </header>

      <section className="grid gap-4 lg:grid-cols-[240px_1fr]">
        <Card className="print-card rounded-md border-[#DDDAD0] p-5">
          <ScoreGauge score={scan.overall_score} riskLevel={scan.risk_level} />
          <div className="mt-4 border-t border-[#ECEAE2] pt-3 text-center">
            <p className="font-mono text-[11px] uppercase tracking-wider text-[#575B62]">
              Provisional rule score
            </p>
            <p className="mt-1 text-xs text-[#575B62]">
              {scan.risk_level} risk band
            </p>
          </div>
          <div className="mt-4 border-t border-[#ECEAE2] pt-3 text-xs text-[#575B62]">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1">
                <Clock className="h-3.5 w-3.5 text-[#164E38]" /> Est. fix time
              </span>
              <b className="tabular-nums text-[#141619]">~{totalMinutes} min</b>
            </div>
            <div className="mt-1.5 flex items-center justify-between">
              <span>Quick wins (≤10m)</span>
              <b className="tabular-nums text-[#164E38]">{quickWins}</b>
            </div>
          </div>
        </Card>

        <Card className="print-card rounded-md border-[#DDDAD0]">
          <CardContent className="p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#575B62]">
                  Audit ledger
                </p>
                <h2
                  className="mt-1 text-xl font-medium text-[#141619]"
                  style={{ fontFamily: "var(--font-serif), Georgia, serif" }}
                >
                  Pillar breakdown &amp; detected stack
                </h2>
              </div>
              <div className="text-right tabular-nums">
                <b className="text-2xl text-[#141619]">
                  {scan.total_rules_checked}
                </b>
                <p className="font-mono text-[11px] text-[#575B62]">of {availableRules} checks</p>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {[
                { label: "Accessibility", score: scan.accessibility_score },
                { label: "Privacy", score: scan.privacy_score },
                { label: "Security", score: scan.security_score },
                { label: "General", score: scan.general_score },
              ].map((item) => (
                <div
                  key={item.label}
                  className="rounded-sm border border-[#DDDAD0] bg-[#FAF9F6] p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs text-[#575B62]">{item.label}</span>
                    <b className="tabular-nums text-sm text-[#141619]">
                      {item.score}
                    </b>
                  </div>
                  <div className="mt-2 h-1.5 overflow-hidden bg-[#E5E2D9]">
                    <div
                      className="h-full bg-[#164E38]"
                      style={{ width: `${item.score}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {[
                {
                  label: "Passed",
                  value: scan.passed_rules_count,
                  tone: "text-[#164E38]",
                },
                { label: "Findings", value: totalIssues, tone: "text-[#141619]" },
                { label: "Not applicable", value: notApplicableChecks.length, tone: "text-[#575B62]" },
                { label: "Not assessed", value: notAssessedChecks.length, tone: "text-amber-800" },
              ].map((item) => (
                <div
                  key={item.label}
                  className="rounded-sm bg-[#F5F4EF] p-3 tabular-nums"
                >
                  <b className={`text-2xl ${item.tone}`}>{item.value}</b>
                  <p className="mt-1 font-mono text-[11px] text-[#575B62]">
                    {item.label}
                  </p>
                </div>
              ))}
            </div>

            <div className="mt-5 border-t border-[#ECEAE2] pt-4">
              <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#575B62]">
                Detected stack &amp; response headers
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {techItems.length ? (
                  techItems.map((item) => (
                    <Badge key={item} variant="outline" className="rounded-sm">
                      {item}
                    </Badge>
                  ))
                ) : (
                  <span className="text-xs text-[#575B62]">
                    No listed analytics, consent platform, or CMS signature
                    detected.
                  </span>
                )}
              </div>
              <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 font-mono text-xs text-[#575B62]">
                <span>
                  HSTS:{" "}
                  {scan.detected_tech.security_headers.hsts ? "Present" : "Missing"}
                </span>
                <span>
                  CSP:{" "}
                  {scan.detected_tech.security_headers.csp ? "Present" : "Missing"}
                </span>
                <span>
                  Nosniff:{" "}
                  {scan.detected_tech.security_headers.x_content_type_options
                    ? "Present"
                    : "Missing"}
                </span>
                <span>
                  Frame-Options:{" "}
                  {scan.detected_tech.security_headers.x_frame_options
                    ? "Present"
                    : "Missing"}
                </span>
              </div>
            </div>
          </CardContent>
        </Card>
      </section>

      <section className="rounded-md border border-[#DDDAD0] bg-white p-5" aria-label="Scan evidence and coverage">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#575B62]">Evidence coverage</p>
            <h2 className="mt-1 text-lg font-medium text-[#141619]">
              {totalIssues > 0
                ? `${totalIssues} finding(s) detected in the assessed checks`
                : coverage?.confidence === "LIMITED"
                  ? "Limited inspection — no findings in the checks that could run"
                  : "No findings detected by the assessed checks"}
            </h2>
          </div>
          {coverage && <Badge variant="outline" className="rounded-sm">{coverage.confidence} confidence · {coverage.coverage_percent}% coverage</Badge>}
        </div>
        <p className="mt-2 text-sm leading-6 text-[#575B62]">
          {totalIssues === 0
            ? "This is not an error-free verdict or a certification. It means only that the rules with enough evidence in this single-page snapshot did not detect an issue. A large website can still have problems on other pages, after JavaScript runs, or inside logged-in flows."
            : "Findings are based on evidence visible in this page snapshot. Other pages and behaviour after scripts run or after interaction may contain additional issues."}
        </p>
        <p className="mt-2 text-xs leading-6 text-[#575B62]">
          {coverage?.scope_summary ?? "One public HTML response and initial response headers. JavaScript rendering, authenticated flows and other pages are not included."}
        </p>
        {coverage && <div className="mt-4 grid gap-3 border-t border-[#ECEAE2] pt-3 sm:grid-cols-4">
          <div><p className="font-mono text-[10px] uppercase text-[#575B62]">HTTP response</p><p className="mt-1 text-sm font-semibold text-[#141619]">HTTP {coverage.response_status}</p></div>
          <div><p className="font-mono text-[10px] uppercase text-[#575B62]">HTML received</p><p className="mt-1 text-sm font-semibold text-[#141619]">{(coverage.response_size_bytes / 1024).toFixed(1)} KB</p></div>
          <div><p className="font-mono text-[10px] uppercase text-[#575B62]">Scripts in snapshot</p><p className="mt-1 text-sm font-semibold text-[#141619]">{coverage.script_count}</p></div>
          <div><p className="font-mono text-[10px] uppercase text-[#575B62]">Readable text</p><p className="mt-1 text-sm font-semibold text-[#141619]">{coverage.visible_text_characters.toLocaleString("en-IN")} characters</p></div>
        </div>}
        {coverage && <div className="mt-3">
          <div className="flex justify-between font-mono text-[10px] text-[#575B62]"><span>Checks assessed</span><span>{coverage.checks_assessed} / {coverage.checks_available}</span></div>
          <div className="mt-1 h-1.5 overflow-hidden bg-[#E5E2D9]"><div className="h-full bg-[#164E38]" style={{ width: `${coverage.coverage_percent}%` }} /></div>
        </div>}
        {coverage?.warnings?.length ? <details className="mt-3 border-t border-[#ECEAE2] pt-3">
          <summary className="cursor-pointer text-xs font-semibold text-[#141619]">Read scan limitations ({coverage.warnings.length})</summary>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-xs leading-5 text-[#575B62]">{coverage.warnings.map((warning, index) => <li key={index}>{warning}</li>)}</ul>
        </details> : null}
      </section>

      <section className="space-y-4">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#164E38]">
              Prioritized findings
            </p>
            <h2
              className="mt-1 text-2xl font-medium text-[#141619]"
              style={{ fontFamily: "var(--font-serif), Georgia, serif" }}
            >
              Issues, business impact &amp; stack patches
            </h2>
          </div>
          <span className="font-mono text-xs text-[#575B62]">
            {filteredIssues.length} shown · {scan.total_rules_checked} checks total
          </span>
        </div>

        <div className="no-print flex flex-wrap gap-1.5 border-b border-[#DDDAD0] pb-3">
          {(["ALL", "ACCESSIBILITY", "PRIVACY", "SECURITY", "GENERAL"] as const).map(
            (key) => (
              <Button
                key={key}
                variant={activePillar === key ? "default" : "ghost"}
                size="sm"
                className="rounded-sm"
                onClick={() => setActivePillar(key)}
              >
                {key === "ALL"
                  ? `All findings (${totalIssues})`
                  : `${pillarLabels[key]} (${
                      scan.issues.filter((x) => x.pillar === key).length
                    })`}
              </Button>
            )
          )}
        </div>

        {filteredIssues.length === 0 ? (
          <Card className="rounded-md border-[#DDDAD0] p-8 text-center">
            <CheckCircle2 className="mx-auto h-6 w-6 text-[#164E38]" />
            <p className="mt-2 text-sm font-semibold text-[#164E38]">
              No findings in this category.
            </p>
            <p className="mt-1 text-xs text-[#575B62]">
              All automated checks in this pillar passed.
            </p>
          </Card>
        ) : (
          filteredIssues.map((issue) => (
            <Card
              key={issue.rule_id}
              className="print-card overflow-hidden rounded-md border-[#DDDAD0]"
            >
              <CardHeader className="pb-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge
                      variant={severityVariant(issue.severity)}
                      className="rounded-sm"
                    >
                      {issue.severity}
                    </Badge>
                    <span className="font-mono text-xs font-semibold text-[#141619]">
                      {issue.rule_id}
                    </span>
                    <span className="text-xs text-[#575B62]">
                      {pillarLabels[issue.pillar]}
                    </span>
                    {issue.business_impact && (
                      <span className="rounded-sm bg-[#F5F4EF] px-2 py-0.5 text-[11px] text-[#575B62]">
                        {issue.business_impact}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-3 font-mono text-xs text-[#575B62]">
                    <span>~{issue.estimated_minutes ?? 10} min fix</span>
                    <span>-{issue.points_deducted} wt</span>
                  </div>
                </div>
                <CardTitle className="mt-2 flex items-start gap-2 text-base">
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                  {issue.title}
                </CardTitle>
              </CardHeader>

              <CardContent className="space-y-4">
                <p className="text-sm leading-7 text-[#575B62]">
                  {issue.description}
                </p>

                <div className="grid gap-3 lg:grid-cols-2">
                  <div className="rounded-sm border border-[#DDDAD0] bg-[#FAF9F6] p-4">
                    <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#575B62]">
                      Why this matters
                    </p>
                    <p className="mt-2 text-sm leading-7 text-[#141619]">
                      {issue.why_it_matters}
                    </p>
                  </div>
                  <div className="rounded-sm border border-[#C6DFCE] bg-[#F1F5F2] p-4">
                    <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#123828]">
                      Recommended change
                    </p>
                    <p className="mt-2 text-sm leading-7 text-[#141619]">
                      {issue.recommendation}
                    </p>
                  </div>
                </div>

                {issue.stack_patch && (
                  <div className="rounded-sm border border-[#DDDAD0] bg-[#FAF9F6] p-4">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#164E38]">
                        Ready-to-paste fix · {issue.stack_patch.label}
                      </p>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="no-print h-7 px-2 text-xs"
                        onClick={() =>
                          copy(issue.stack_patch!.code, `${issue.rule_id}-patch`)
                        }
                      >
                        {copied === `${issue.rule_id}-patch` ? (
                          <>
                            <Check className="mr-1 h-3 w-3 text-[#164E38]" /> Copied
                          </>
                        ) : (
                          <>
                            <Copy className="mr-1 h-3 w-3" /> Copy patch
                          </>
                        )}
                      </Button>
                    </div>
                    <pre className="mt-2 overflow-x-auto whitespace-pre-wrap rounded-sm bg-[#141619] p-3 font-mono text-xs leading-5 text-[#E4EFE7]">
                      {issue.stack_patch.code}
                    </pre>
                  </div>
                )}

                {issue.affected_snippets.length > 0 && (
                  <div className="rounded-sm border border-[#DDDAD0] p-4">
                    <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#575B62]">
                      Evidence from page
                    </p>
                    <div className="mt-2 space-y-2">
                      {issue.affected_snippets.map((snippet, index) => (
                        <pre
                          key={index}
                          className="overflow-x-auto whitespace-pre-wrap break-words rounded-sm bg-[#141619] p-3 font-mono text-xs leading-5 text-[#E4EFE7]"
                        >
                          {snippet}
                        </pre>
                      ))}
                    </div>
                    <div className="no-print mt-2 flex justify-end">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() =>
                          copy(issue.affected_snippets.join("\n"), issue.rule_id)
                        }
                      >
                        {copied === issue.rule_id ? (
                          <>
                            <Check className="mr-1 h-3.5 w-3.5" /> Copied
                          </>
                        ) : (
                          "Copy evidence"
                        )}
                      </Button>
                    </div>
                  </div>
                )}

                <div className="rounded-sm border border-[#DDDAD0] p-4">
                  <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#575B62]">
                    How to verify the fix
                  </p>
                  <ol className="mt-2 list-decimal space-y-1.5 pl-4 text-sm leading-6 text-[#141619]">
                    {issue.verification_steps.map((step, index) => (
                      <li key={index}>{step}</li>
                    ))}
                  </ol>
                </div>

                <p className="font-mono text-xs text-[#575B62]">
                  Reference: {issue.legal_reference}
                </p>
              </CardContent>
            </Card>
          ))
        )}
      </section>

      <details className="print-card rounded-md border border-[#DDDAD0] bg-white p-5">
        <summary className="cursor-pointer text-sm font-semibold text-[#141619]">
          Passed checks ({scan.passed_checks.length})
        </summary>
        <p className="mt-2 text-xs leading-6 text-[#575B62]">
          These checks passed automated inspection on the fetched page. They do not
          replace manual keyboard and user-flow testing.
        </p>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {scan.passed_checks.map((item) => (
            <div
              key={item.rule_id}
              className="flex items-start gap-2 rounded-sm bg-[#F1F5F2] px-3 py-2"
            >
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#164E38]" />
              <span className="text-xs text-[#141619]">
                {item.title}
                <small className="ml-1.5 font-mono text-[11px] text-[#575B62]">
                  {item.rule_id}
                </small>
              </span>
            </div>
          ))}
        </div>
      </details>

            <section className="print-card rounded-md border border-[#DDDAD0] bg-white p-5">
        <h2 className="text-sm font-semibold text-[#141619]">Not applicable ({notApplicableChecks.length})</h2>
        <p className="mt-1 text-xs leading-5 text-[#575B62]">These checks did not apply to elements or flows found in the fetched page. They are not counted as passed.</p>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">{notApplicableChecks.map((item) => <div key={item.rule_id} className="rounded-sm border border-[#DDDAD0] bg-[#FAF9F6] p-3"><p className="text-xs font-semibold text-[#141619]">{item.title} <span className="font-mono text-[10px] text-[#575B62]">{item.rule_id}</span></p><p className="mt-1 text-xs leading-5 text-[#575B62]">{item.reason}</p></div>)}</div>
      </section>
      <section className="print-card rounded-md border border-[#DDDAD0] bg-white p-5">
        <h2 className="text-sm font-semibold text-[#141619]">Not assessed ({notAssessedChecks.length})</h2>
        <p className="mt-1 text-xs leading-5 text-[#575B62]">The fetched response did not provide enough evidence. These checks are not counted as passed.</p>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">{notAssessedChecks.map((item) => <div key={item.rule_id} className="rounded-sm border border-[#DDDAD0] bg-[#FAF9F6] p-3"><p className="text-xs font-semibold text-[#141619]">{item.title} <span className="font-mono text-[10px] text-[#575B62]">{item.rule_id}</span></p><p className="mt-1 text-xs leading-5 text-[#575B62]">{item.reason}</p></div>)}</div>
      </section>
      <section className="print-card rounded-md border border-[#DDDAD0] bg-[#FAF9F6] p-5">
        <h2 className="text-sm font-semibold text-[#141619]">
          Scope and limitations
        </h2>
        <p className="mt-2 text-xs leading-6 text-[#575B62]">
          This review inspects one submitted public URL, its initial HTML response
          and selected HTTP headers. It does not crawl the domain, execute client-side
          JavaScript, test authenticated or post-interaction states, or establish legal
          sufficiency. A passing check is not proof that the site is error-free. Verify
          important findings manually before making business or legal decisions.
        </p>
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 font-mono text-xs text-[#575B62]">
          <span>Duration: {(scan.scan_duration_ms / 1000).toFixed(1)}s</span>
          <span>Assessed: {scan.total_rules_checked} / {availableRules}</span>
          <span>Passed: {scan.passed_rules_count}</span>
          <span>Findings: {totalIssues}</span>
          <span>Not applicable: {notApplicableChecks.length}</span>
          <span>Not assessed: {notAssessedChecks.length}</span>
        </div>
      </section>
    </main>
  );
}
