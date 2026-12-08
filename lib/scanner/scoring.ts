import type { ComplianceIssue, DetectedTech, RemediationSummary } from "@/lib/types";

interface RuleMeta {
  minutes: number;
  impact: string;
}

const RULE_META: Record<string, RuleMeta> = {
  "ACC-01": { minutes: 2, impact: "Screen readers & global language indexing" },
  "ACC-02": { minutes: 10, impact: "Accessibility compliance & image search traffic" },
  "ACC-03": { minutes: 15, impact: "Lead-form & checkout completion rates" },
  "ACC-04": { minutes: 10, impact: "Keyboard & assistive navigation" },
  "ACC-05": { minutes: 15, impact: "Document structure & SEO clarity" },
  "ACC-06": { minutes: 20, impact: "Landmark navigation & semantic layout" },
  "ACC-07": { minutes: 5, impact: "Embedded widget & video accessibility" },
  "ACC-08": { minutes: 2, impact: "Mobile readability & zoom support" },
  "ACC-09": { minutes: 5, impact: "Keyboard focus visibility" },
  "ACC-10": { minutes: 10, impact: "Interactive element semantics" },
  "ACC-11": { minutes: 10, impact: "Descriptive link clarity" },
  "ACC-12": { minutes: 10, impact: "Skip-navigation efficiency" },
  "ACC-13": { minutes: 15, impact: "Table & data comprehension" },
  "ACC-14": { minutes: 10, impact: "Media & motion control" },
  "PRIV-01": { minutes: 20, impact: "DPDP / GDPR / CCPA legal readiness" },
  "PRIV-02": { minutes: 25, impact: "Cookie consent & ad-tracker compliance" },
  "PRIV-03": { minutes: 15, impact: "Customer trust & terms transparency" },
  "PRIV-04": { minutes: 10, impact: "Buyer confidence & refund clarity" },
  "PRIV-05": { minutes: 5, impact: "Business legitimacy & user inquiries" },
  "SEC-01": { minutes: 15, impact: "Browser trust warnings & data encryption" },
  "SEC-02": { minutes: 10, impact: "Transport security (HSTS)" },
  "SEC-03": { minutes: 25, impact: "XSS & script-injection defense (CSP)" },
  "SEC-04": { minutes: 5, impact: "MIME-sniffing & clickjacking protection" },
  "SEC-05": { minutes: 10, impact: "Mixed-content warning elimination" },
  "SEC-06": { minutes: 5, impact: "External link tabnabbing protection" },
  "GEN-01": { minutes: 5, impact: "Search snippet click-through rate" },
  "GEN-02": { minutes: 5, impact: "Search engine summary & previews" },
  "GEN-03": { minutes: 5, impact: "Duplicate-URL canonicalization" },
  "GEN-04": { minutes: 10, impact: "Social sharing & link preview cards" },
  "GEN-05": { minutes: 5, impact: "Brand favicon & structured identity" },
};

export function generateStackPatch(
  ruleId: string,
  tech: DetectedTech
): { label: string; code: string } | null {
  const isNext = tech.cms_or_framework.some((item) => /next\.js/i.test(item));
  const isWordPress = tech.cms_or_framework.some((item) => /wordpress/i.test(item));

  if (ruleId === "SEC-02" || ruleId === "SEC-03" || ruleId === "SEC-04") {
    if (isNext) {
      return {
        label: "Next.js (next.config.ts)",
        code: `// Add inside nextConfig.headers() in next.config.ts
async headers() {
  return [{
    source: "/(.*)",
    headers: [
      { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "X-Frame-Options", value: "SAMEORIGIN" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" }
    ]
  }];
}`,
      };
    }
    if (isWordPress) {
      return {
        label: "Apache / WordPress (.htaccess)",
        code: `# Add to .htaccess
<IfModule mod_headers.c>
  Header always set Strict-Transport-Security "max-age=31536000; includeSubDomains"
  Header always set X-Content-Type-Options "nosniff"
  Header always set X-Frame-Options "SAMEORIGIN"
  Header always set Referrer-Policy "strict-origin-when-cross-origin"
</IfModule>`,
      };
    }
    return {
      label: "Static / Netlify / Vercel (_headers)",
      code: `/*
  Strict-Transport-Security: max-age=31536000; includeSubDomains
  X-Content-Type-Options: nosniff
  X-Frame-Options: SAMEORIGIN
  Referrer-Policy: strict-origin-when-cross-origin`,
    };
  }

  if (ruleId === "ACC-01") {
    return {
      label: "HTML root element",
      code: `<html lang="en"> <!-- Use the primary ISO 639-1 language code of your page -->`,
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

  const top_priority_rules = [...enriched]
    .sort((a, b) => {
      const roiA = a.points_deducted / Math.max(1, a.estimated_minutes ?? 10);
      const roiB = b.points_deducted / Math.max(1, b.estimated_minutes ?? 10);
      return roiB - roiA;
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
        "WCAG 2.2 AA",
        "India DPDP / EU GDPR",
        "OWASP Security Headers",
        "Search & Social Metadata",
      ],
    },
  };
}
