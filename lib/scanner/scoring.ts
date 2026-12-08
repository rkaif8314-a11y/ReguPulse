import type { ComplianceIssue, DetectedTech, RemediationSummary } from "@/lib/types";

interface RuleMeta {
  minutes: number;
  impact: string;
}

/**
 * Human-reviewable remediation estimates for the 30 rules in rules.ts.
 * These are planning estimates, not guarantees or measured repair times.
 */
const RULE_META: Record<string, RuleMeta> = {
  "ACC-01": { minutes: 2, impact: "Screen-reader language and indexing clarity" },
  "ACC-02": { minutes: 10, impact: "Image alternatives and assistive context" },
  "ACC-03": { minutes: 15, impact: "Form completion and accessible controls" },
  "ACC-04": { minutes: 10, impact: "Accessible names for buttons and links" },
  "ACC-05": { minutes: 15, impact: "Heading structure and document navigation" },
  "ACC-06": { minutes: 20, impact: "Landmark navigation and semantic page layout" },
  "ACC-07": { minutes: 5, impact: "Embedded widget and frame accessibility" },
  "ACC-08": { minutes: 2, impact: "Mobile readability and user zoom" },
  "ACC-09": { minutes: 10, impact: "Motion control and media usability" },
  "ACC-10": { minutes: 10, impact: "Descriptive link purpose and navigation" },
  "ACC-11": { minutes: 10, impact: "Table structure and data comprehension" },
  "ACC-12": { minutes: 10, impact: "Predictable keyboard focus order" },
  "ACC-13": { minutes: 5, impact: "Keyboard skip-navigation efficiency" },
  "ACC-14": { minutes: 10, impact: "Reliable label and ARIA reference relationships" },
  "PRV-01": { minutes: 15, impact: "HTTPS transport and browser trust" },
  "PRV-02": { minutes: 20, impact: "Privacy transparency for visitors" },
  "PRV-03": { minutes: 25, impact: "Tracker disclosure and consent controls" },
  "PRV-04": { minutes: 15, impact: "Terms transparency for account and service flows" },
  "PRV-05": { minutes: 10, impact: "Buyer confidence and cancellation clarity" },
  "PRV-06": { minutes: 10, impact: "Secure loading of page assets" },
  "PRV-07": { minutes: 5, impact: "Safer external-link navigation" },
  "PRV-08": { minutes: 20, impact: "Baseline response-header protections" },
  "PRV-09": { minutes: 5, impact: "Clear business and privacy contact route" },
  "PRV-10": { minutes: 10, impact: "Safer session-cookie attributes" },
  "GEN-01": { minutes: 5, impact: "Search snippets and browser-tab clarity" },
  "GEN-02": { minutes: 5, impact: "Search summaries and page previews" },
  "GEN-03": { minutes: 5, impact: "Canonical URL clarity and duplicate-page handling" },
  "GEN-04": { minutes: 10, impact: "Social sharing and link-preview quality" },
  "GEN-05": { minutes: 5, impact: "Brand favicon and browser identity" },
  "GEN-06": { minutes: 10, impact: "Structured page identity for discovery systems" },
};

function securityHeadersPatch(tech: DetectedTech) {
  const isNext = tech.cms_or_framework.some((item) => /next\.js/i.test(item));
  const isWordPress = tech.cms_or_framework.some((item) => /wordpress/i.test(item));
  const headers = [
    'Strict-Transport-Security: max-age=31536000; includeSubDomains',
    'X-Content-Type-Options: nosniff',
    'X-Frame-Options: SAMEORIGIN',
    'Referrer-Policy: strict-origin-when-cross-origin',
    "Content-Security-Policy-Report-Only: default-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'self'",
  ];

  if (isNext) {
    return {
      label: "Next.js (next.config.ts)",
      code: `// Merge into your existing nextConfig.headers() configuration.
 // First confirm HTTPS is active and HTTP redirects to HTTPS before enabling HSTS.
 // CSP is Report-Only initially so you can review violations without breaking the site.
async headers() {
  return [{
    source: "/(.*)",
    headers: [
      { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "X-Frame-Options", value: "SAMEORIGIN" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "Content-Security-Policy-Report-Only", value: "default-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'self'" }
    ]
  }];
}`,
    };
  }

  if (isWordPress) {
    return {
      label: "Apache / WordPress (.htaccess)",
      code: `# Add to .htaccess after confirming HTTPS is active and HTTP redirects to HTTPS.
# CSP is Report-Only at first; review reports and add legitimate third-party origins before enforcement.
<IfModule mod_headers.c>
  Header always set Strict-Transport-Security "max-age=31536000; includeSubDomains"
  Header always set X-Content-Type-Options "nosniff"
  Header always set X-Frame-Options "SAMEORIGIN"
  Header always set Referrer-Policy "strict-origin-when-cross-origin"
  Header always set Content-Security-Policy-Report-Only "default-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'self'"
</IfModule>`,
    };
  }

  return {
    label: "Static host / Netlify / Vercel (_headers)",
    code: `/*
  Strict-Transport-Security: max-age=31536000; includeSubDomains
  X-Content-Type-Options: nosniff
  X-Frame-Options: SAMEORIGIN
  Referrer-Policy: strict-origin-when-cross-origin
  Content-Security-Policy-Report-Only: default-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'self'

# Confirm HTTPS and redirects before using HSTS. Review CSP report-only violations and
# add required script, image, font and API origins before enforcing a CSP.`,
  };
}

export function generateStackPatch(
  ruleId: string,
  tech: DetectedTech
): { label: string; code: string } | null {
  if (["PRV-01", "PRV-08"].includes(ruleId)) {
    return securityHeadersPatch(tech);
  }

  if (ruleId === "ACC-01") {
    return {
      label: "HTML root element",
      code: `<html lang="en"> <!-- Replace "en" with the primary language code used by this page. -->`,
    };
  }

  if (ruleId === "ACC-08") {
    return {
      label: "HTML <head> viewport",
      code: `<meta name="viewport" content="width=device-width, initial-scale=1">`,
    };
  }

  if (ruleId === "GEN-03") {
    return {
      label: "HTML <head> canonical tag",
      code: `<link rel="canonical" href="https://yourdomain.com/current-page">`,
    };
  }

  return null;
}

export function enrichIssuesWithRemediation(
  issues: ComplianceIssue[],
  tech: DetectedTech
): { enriched: ComplianceIssue[]; summary: RemediationSummary } {
  const enriched = issues.map((issue) => {
    const meta = RULE_META[issue.rule_id] ?? {
      minutes: 10,
      impact: "Site quality and user trust",
    };

    return {
      ...issue,
      estimated_minutes: meta.minutes,
      business_impact: meta.impact,
      stack_patch: generateStackPatch(issue.rule_id, tech),
    };
  });

  const total_estimated_minutes = enriched.reduce(
    (sum, item) => sum + (item.estimated_minutes ?? 10),
    0
  );
  const quick_wins_count = enriched.filter(
    (item) => (item.estimated_minutes ?? 10) <= 10
  ).length;

  // Transparent prioritisation: estimated score points recovered per fix minute.
  // The engine's points_deducted already reflects the rule's configured severity.
  const top_priority_rules = [...enriched]
    .sort((a, b) => {
      const roiA = a.points_deducted / Math.max(1, a.estimated_minutes ?? 10);
      const roiB = b.points_deducted / Math.max(1, b.estimated_minutes ?? 10);
      return roiB - roiA || a.rule_id.localeCompare(b.rule_id);
    })
    .slice(0, 3)
    .map((item) => item.rule_id);

  return {
    enriched,
    summary: {
      total_estimated_minutes,
      quick_wins_count,
      top_priority_rules,
      frameworks_covered: [
        "WCAG 2.2-oriented structural checks",
        "Privacy and consent signals",
        "OWASP-aligned response-header practices",
        "Search and social metadata",
      ],
    },
  };
}
