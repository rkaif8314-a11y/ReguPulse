import * as cheerio from "cheerio";
import http from "node:http";
import https from "node:https";
import net from "node:net";
import type { ComplianceIssue, DetectedTech, PassedCheck, ScanResult } from "@/lib/types";
import { computeRiskLevel } from "@/lib/utils";
import { COMPLIANCE_RULES } from "./rules";
import { getRuleGuidance } from "./guidance";
import { enrichIssuesWithRemediation } from "./scoring";
import { resolveSafeUrl, SSRFError, type SafeAddress, type SafeTarget } from "./ssrf-guard";

const MAX_REDIRECTS = 3;
const TIMEOUT_MS = 10_000;
const MAX_BODY_BYTES = 2 * 1024 * 1024;

type PageResponse = { status: number; headers: Record<string, string | string[] | undefined>; body: string };

function requestPinned(target: SafeTarget): Promise<PageResponse> {
  return new Promise((resolve, reject) => {
    const { url, addresses } = target;
    const first = addresses[0];
    if (!first) { reject(new SSRFError("The website domain did not resolve.")); return; }
    const lookup = (_hostname: string, options: { all?: boolean } | number, callback: (...args: unknown[]) => void) => {
      if (typeof options === "object" && options.all) callback(null, addresses);
      else callback(null, first.address, first.family);
    };
    const commonOptions = {
      method: "GET" as const,
      headers: {
        "User-Agent": "ReguPulse-WebsiteReview/2.0",
        Accept: "text/html,application/xhtml+xml",
        "Accept-Encoding": "identity",
        "Accept-Language": "en-IN,en;q=0.9",
      },
      lookup: lookup as never,
      timeout: TIMEOUT_MS,
      maxHeaderSize: 16 * 1024,
    };
    let request: http.ClientRequest;
    const onResponse = (response: http.IncomingMessage) => {
      const chunks: Buffer[] = [];
      let bytes = 0;
      response.on("data", (chunk: Buffer) => {
        bytes += chunk.length;
        if (bytes > MAX_BODY_BYTES) {
          request.destroy(new Error("The page is larger than the 2 MB review limit."));
          return;
        }
        chunks.push(chunk);
      });
      response.on("end", () => {
        const body = Buffer.concat(chunks).toString("utf8");
        const headers: Record<string, string | string[] | undefined> = {};
        for (const [key, value] of Object.entries(response.headers)) headers[key.toLowerCase()] = value;
        resolve({ status: response.statusCode ?? 0, headers, body });
      });
      response.on("error", reject);
    };
    request = url.protocol === "https:"
      ? https.request(url, { ...commonOptions, servername: net.isIP(url.hostname.replace(/^\[|\]$/g, "")) === 0 ? url.hostname.replace(/^\[|\]$/g, "") : undefined }, onResponse)
      : http.request(url, commonOptions, onResponse);
    request.on("timeout", () => request.destroy(new Error("The website took too long to respond.")));
    request.on("error", reject);
    request.end();
  });
}

async function fetchHtmlSafely(rawUrl: string): Promise<{ requestedUrl: URL; finalUrl: URL; html: string; headers: Record<string, string | string[] | undefined>; status: number }> {
  let target = await resolveSafeUrl(rawUrl);
  const requestedUrl = target.url;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    const response = await requestPinned(target);
    if ([301, 302, 303, 307, 308].includes(response.status)) {
      const location = response.headers.location;
      const destination = Array.isArray(location) ? location[0] : location;
      if (!destination) throw new Error(`Redirect (${response.status}) did not include a Location header.`);
      if (hop === MAX_REDIRECTS) throw new Error("The website redirected too many times.");
      target = await resolveSafeUrl(new URL(destination, target.url).toString());
      continue;
    }
    if (response.status < 200 || response.status >= 300) throw new Error(`The website returned HTTP ${response.status}.`);
    const contentType = String(response.headers["content-type"] ?? "").toLowerCase();
    if (!contentType.includes("text/html") && !contentType.includes("application/xhtml+xml")) throw new Error(`The address did not return an HTML page (${contentType || "unknown content type"}).`);
    return { requestedUrl, finalUrl: target.url, html: response.body, headers: response.headers, status: response.status };
  }
  throw new SSRFError("Redirect validation terminated unexpectedly.");
}

function detectTechStack(html: string, headers: Record<string, string | string[] | undefined>): DetectedTech {
  const lowerHtml = html.toLowerCase();
  const signatures: Record<"analytics" | "consent_platforms" | "cms_or_framework", Array<[string, RegExp]>> = {
    analytics: [
      ["Google Analytics / Tag Manager", /googletagmanager\.com|google-analytics\.com|gtag\(/i],
      ["Meta Pixel", /connect\.facebook\.net\/.*fbevents|fbq\(/i],
      ["TikTok Pixel", /analytics\.tiktok\.com|ttq\./i],
      ["Hotjar", /static\.hotjar\.com|hj\(/i],
      ["Microsoft Clarity", /clarity\.ms\/tag/i],
      ["Segment", /cdn\.segment\.com|analytics\.load/i],
    ],
    consent_platforms: [
      ["Cookiebot", /cookiebot\.com|consent\.cookiebot/i],
      ["OneTrust", /onetrust\.com|optanon/i],
      ["Osano", /cmp\.osano\.com/i],
      ["Klaro", /klaro/i],
      ["CookieYes", /cookieyes\.com|cky-consent/i],
      ["Consent interface markup", /(cookie-consent|cookie-banner|cc-window|gdpr-consent)/i],
    ],
    cms_or_framework: [
      ["Next.js", /__next_data__|_next\/static/i], ["WordPress", /wp-content|wp-includes/i],
      ["Shopify", /cdn\.shopify\.com|shopify\.theme/i], ["Webflow", /webflow\.js|data-wf-site/i],
      ["React", /data-reactroot|__react/i],
    ],
  };
  const matchList = (items: Array<[string, RegExp]>) => items.filter(([, pattern]) => pattern.test(lowerHtml)).map(([name]) => name);
  return {
    analytics: matchList(signatures.analytics),
    consent_platforms: matchList(signatures.consent_platforms),
    cms_or_framework: matchList(signatures.cms_or_framework),
    security_headers: {
      hsts: Boolean(headers["strict-transport-security"]),
      csp: Boolean(headers["content-security-policy"]),
      x_content_type_options: Boolean(headers["x-content-type-options"]),
      x_frame_options: Boolean(headers["x-frame-options"]),
    },
  };
}

const SCRIPT_RENDERED_RULES = new Set([
  "ACC-02", "ACC-03", "ACC-04", "ACC-05", "ACC-06", "ACC-07", "ACC-08", "ACC-09", "ACC-10", "ACC-11", "ACC-12", "ACC-13", "ACC-14",
  "PRV-02", "PRV-03", "PRV-04", "PRV-05", "PRV-09",
]);

function looksLikeAuthenticationWall(requestedUrl: URL, finalUrl: URL, html: string, visibleText: string): boolean {
  const source = `${html} ${visibleText}`.toLowerCase();
  const finalHost = finalUrl.hostname.toLowerCase();
  const requestedHost = requestedUrl.hostname.toLowerCase();
  const loginRoute = /\/(login|log-in|signin|sign-in|sso)(\/|$)/i.test(finalUrl.pathname);
  const authMarkers = [
    /log in to vercel|sign in to vercel/,
    /next=%2fsso-api|sso-api\?/i,
    /single sign-on|single sign on|sso login/i,
    /<input[^>]+type=["']password["']/i,
    /continue with (google|github|email)/i,
  ];
  const markerCount = authMarkers.filter((pattern) => pattern.test(source)).length;
  const redirectedToDifferentHost = finalHost !== requestedHost;
  // Do not audit a hosting-provider SSO page as if it were the submitted website.
  if (redirectedToDifferentHost && (loginRoute || markerCount >= 1)) return true;
  // Also reject a same-host login wall when it is clearly an access gate, not a public page.
  return loginRoute && markerCount >= 2;
}

function looksLikeBotChallenge(html: string, visibleText: string): boolean {
  const source = `${html} ${visibleText}`.toLowerCase();
  const markers = [
    /verify you are human|are you human|are you a robot/,
    /checking your browser|performing security verification/,
    /unusual traffic from your computer network/,
    /enable javascript and cookies to continue/,
    /access denied.{0,120}(reference|incident|ray id)/,
    /cf-chl-|__cf_chl|challenge-platform/,
    /akamai reference number|incapsula incident id/,
  ];
  return markers.filter((pattern) => pattern.test(source)).length >= 2 || /verify you are human|unusual traffic from your computer network|enable javascript and cookies to continue/.test(source);
}

export async function scanWebsite(rawUrl: string): Promise<ScanResult> {
  const startedAt = Date.now();
  const { requestedUrl, finalUrl, html, headers, status } = await fetchHtmlSafely(rawUrl);
  const $ = cheerio.load(html);
  const detectedTech = detectTechStack(html, headers);
  const textOnly = cheerio.load(html);
  textOnly("script, style, noscript").remove();
  const visibleText = textOnly("body").text().replace(/\s+/g, " ").trim();
  if (looksLikeAuthenticationWall(requestedUrl, finalUrl, html, visibleText)) {
    throw new Error(`The submitted URL redirected to an authentication or hosting-provider login page (${finalUrl.hostname}). ReguPulse did not audit that login page or generate a score. If this is your Vercel preview, disable Deployment Protection for the preview or use a publicly accessible production URL, then scan again.`);
  }
  if (looksLikeBotChallenge(html, visibleText)) throw new Error("The website returned a bot-protection or verification page instead of its normal content. ReguPulse did not generate a score. Try again later or provide a page that is publicly accessible to automated inspection.");
  const scriptCount = $("script").length;
  const meaningfulContentNodes = $("main, article, h1, h2, p, nav, form, [role='main']").length;
  const scriptHeavy = scriptCount >= 4 && visibleText.length < 120 && meaningfulContentNodes <= 2;

  const issues: ComplianceIssue[] = [];
  const passedChecks: PassedCheck[] = [];
  const notApplicableChecks: PassedCheck[] = [];
  const notAssessedChecks: PassedCheck[] = [];
  const pillars = ["ACCESSIBILITY", "PRIVACY", "SECURITY", "GENERAL"] as const;
  const deductions: Record<(typeof pillars)[number], number> = { ACCESSIBILITY: 0, PRIVACY: 0, SECURITY: 0, GENERAL: 0 };

  for (const rule of COMPLIANCE_RULES) {
    if (scriptHeavy && SCRIPT_RENDERED_RULES.has(rule.id)) {
      notAssessedChecks.push({ rule_id: rule.id, pillar: rule.pillar, title: rule.title, reason: "The initial HTML contains very little readable content and appears to be a JavaScript-rendered application shell. This content-dependent rule was not treated as a pass or a failure because client-side JavaScript was not executed." });
      continue;
    }
    const result = rule.evaluate({ $, url: finalUrl, html, headers: Object.fromEntries(Object.entries(headers).map(([key, value]) => [key, Array.isArray(value) ? value.join(", ") : value || ""])), visibleText, detectedTech });
    if (result.not_applicable) {
      notApplicableChecks.push({ rule_id: rule.id, pillar: rule.pillar, title: rule.title, reason: result.description });
      continue;
    }
    if (result.not_assessed) {
      notAssessedChecks.push({ rule_id: rule.id, pillar: rule.pillar, title: rule.title, reason: result.description });
      continue;
    }
    if (result.passed) {
      passedChecks.push({ rule_id: rule.id, pillar: rule.pillar, title: rule.title });
    } else {
      deductions[rule.pillar] += rule.points_deducted;
      issues.push({
        rule_id: rule.id, pillar: rule.pillar, severity: rule.severity, title: rule.title,
        legal_reference: rule.legal_reference, description: result.description,
        affected_snippets: result.affected_snippets.slice(0, 3), points_deducted: rule.points_deducted,
        ...getRuleGuidance(rule.id, result.description),
      });
    }
  }

  const excludedRuleIds = new Set([...notApplicableChecks, ...notAssessedChecks].map((check) => check.rule_id));
  const pillarScores = Object.fromEntries(pillars.map((pillar) => {
    const eligibleRules = COMPLIANCE_RULES.filter((rule) => rule.pillar === pillar && !excludedRuleIds.has(rule.id));
    const maxDeductions = eligibleRules.reduce((sum, rule) => sum + rule.points_deducted, 0);
    return [pillar, maxDeductions === 0 ? 100 : Math.max(0, Math.min(100, Math.round(100 - (deductions[pillar] / maxDeductions) * 100)))];
  })) as Record<(typeof pillars)[number], number>;
  const overallScore = Math.round(pillarScores.ACCESSIBILITY * 0.35 + pillarScores.PRIVACY * 0.25 + pillarScores.SECURITY * 0.20 + pillarScores.GENERAL * 0.20);
  const severityRank: Record<ComplianceIssue["severity"], number> = { CRITICAL: 4, HIGH: 3, MODERATE: 2, LOW: 1 };
  issues.sort((a, b) => severityRank[b.severity] - severityRank[a.severity]);
  const { enriched, summary } = enrichIssuesWithRemediation(issues, detectedTech);

  return {
    target_url: finalUrl.toString(),
    normalized_domain: finalUrl.hostname.replace(/^www\./, "").toLowerCase(),
    overall_score: overallScore,
    accessibility_score: pillarScores.ACCESSIBILITY,
    privacy_score: pillarScores.PRIVACY,
    security_score: pillarScores.SECURITY,
    general_score: pillarScores.GENERAL,
    risk_level: computeRiskLevel(overallScore),
    detected_tech: detectedTech,
    issues: enriched,
    passed_checks: passedChecks,
    not_applicable_checks: notApplicableChecks,
    not_assessed_checks: notAssessedChecks,
    scan_coverage: {
      checks_available: COMPLIANCE_RULES.length,
      checks_assessed: passedChecks.length + issues.length,
      checks_passed: passedChecks.length,
      checks_with_findings: issues.length,
      checks_not_applicable: notApplicableChecks.length,
      checks_not_assessed: notAssessedChecks.length,
      coverage_percent: Math.round(((passedChecks.length + issues.length) / COMPLIANCE_RULES.length) * 100),
      page_count: 1,
      client_side_javascript_executed: false as const,
      content_mode: scriptHeavy ? "script_heavy_html_snapshot" as const : "static_html_snapshot" as const,
      confidence: (scriptHeavy || ((passedChecks.length + issues.length) / COMPLIANCE_RULES.length) < 0.6 || passedChecks.length + issues.length < 12 ? "LIMITED" : "PARTIAL") as "LIMITED" | "PARTIAL",
      response_status: status,
      response_content_type: String(headers["content-type"] ?? ""),
      response_size_bytes: Buffer.byteLength(html, "utf8"),
      script_count: scriptCount,
      visible_text_characters: visibleText.length,
      scope_summary: "One public page's initial HTML response and selected HTTP response headers. No JavaScript rendering, authenticated-flow testing, post-interaction testing or internal-link crawling.",
      warnings: [
        ...(scriptHeavy ? ["This page appears to rely heavily on JavaScript and contains very little readable content in its initial HTML. Content-dependent checks were marked Not assessed."] : []),
        "Only the submitted URL's initial public HTML response and selected HTTP response headers were inspected. Other pages on the domain were not crawled.",
        "Client-side JavaScript was not executed. Content, controls, cookies and network requests created after scripts run or after user interaction may not be represented.",
        "A passing check means only that the specific rule did not detect an issue in the fetched response. It does not prove the website is error-free, secure or compliant.",
        "Privacy and legal signals are technical indicators only; legal sufficiency requires human review.",
        ...(notAssessedChecks.length ? [`${notAssessedChecks.length} rule(s) lacked enough evidence to assess and were not counted as passed.`] : []),
      ],
    },
    score_is_provisional: true,
    scan_duration_ms: Date.now() - startedAt,
    total_rules_checked: passedChecks.length + issues.length,
    total_rules_available: COMPLIANCE_RULES.length,
    passed_rules_count: passedChecks.length,
    created_at: new Date().toISOString(),
    remediation_summary: summary,
  };
}
