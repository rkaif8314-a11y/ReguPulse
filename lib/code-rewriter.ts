import * as cheerio from "cheerio";

export interface RewriteOutput {
  rewritten_source: string;
  changes_applied: string[];
  patch: string;
}

function buildUnifiedDiff(filename: string, original: string, updated: string): string {
  if (original === updated) return "";
  const a = original.split("\n");
  const b = updated.split("\n");
  const lines: string[] = [`--- a/${filename}`, `+++ b/${filename}`];
  const max = Math.max(a.length, b.length);
  let i = 0;

  while (i < max) {
    if (a[i] === b[i]) {
      i++;
      continue;
    }
    const start = Math.max(0, i - 2);
    let end = i;
    while (end < max && (a[end] !== b[end] || (end + 1 < max && a[end + 1] !== b[end + 1]))) {
      end++;
    }
    const hunkEnd = Math.min(max, end + 2);
    lines.push(`@@ -${start + 1},${Math.max(1, hunkEnd - start)} +${start + 1},${Math.max(1, hunkEnd - start)} @@`);
    for (let k = start; k < hunkEnd; k++) {
      const oldLine = a[k];
      const newLine = b[k];
      if (oldLine === newLine) {
        if (oldLine !== undefined) lines.push(` ${oldLine}`);
      } else {
        if (oldLine !== undefined) lines.push(`-${oldLine}`);
        if (newLine !== undefined) lines.push(`+${newLine}`);
      }
    }
    i = hunkEnd;
  }

  return lines.join("\n");
}

function rewriteHtmlLike(source: string, changes: string[]): string {
  const isFullDocument = /<html\b/i.test(source);
  const $ = cheerio.load(source, { xmlMode: false });

  // 1. Add missing lang attribute on <html>
  const htmlEl = $("html").first();
  if (htmlEl.length && !htmlEl.attr("lang")) {
    htmlEl.attr("lang", "en");
    changes.push('Added lang="en" to <html> root element');
  }

  // 2. Fix restrictive viewport meta tag
  const viewport = $('meta[name="viewport"]').first();
  if (viewport.length) {
    const content = (viewport.attr("content") || "").toLowerCase();
    if (/user-scalable\s*=\s*(no|0)|maximum-scale\s*=\s*1(\.0)?\b/.test(content)) {
      viewport.attr("content", "width=device-width, initial-scale=1");
      changes.push("Removed zoom restrictions from viewport meta tag");
    }
  }

  // 3. Add missing <title> if <head> exists
  if (isFullDocument && $("head").length && !$("title").text().trim()) {
    if ($("title").length) {
      $("title").first().text("Page Title — Update Before Publishing");
    } else {
      $("head").prepend("\n  <title>Page Title — Update Before Publishing</title>");
    }
    changes.push("Inserted missing <title> element in <head>");
  }

  // 4. Add alt attributes to <img> tags missing alt
  let imgFixed = 0;
  $("img").each((_, el) => {
    const hasAlt = $(el).attr("alt") !== undefined;
    const ariaHidden = $(el).attr("aria-hidden") === "true";
    const role = $(el).attr("role");
    if (!hasAlt && !ariaHidden && role !== "presentation" && role !== "none") {
      $(el).attr("alt", "TODO: describe this image");
      imgFixed++;
    }
  });
  if (imgFixed > 0) {
    changes.push(`Added alt attribute placeholder to ${imgFixed} <img> element(s)`);
  }

  // 5. Add rel="noopener noreferrer" to target="_blank" links
  let linksFixed = 0;
  $('a[target="_blank"], a[target=\'_blank\']').each((_, el) => {
    const rel = ($(el).attr("rel") || "").trim();
    const parts = new Set(rel ? rel.split(/\s+/) : []);
    if (!parts.has("noopener") || !parts.has("noreferrer")) {
      parts.add("noopener");
      parts.add("noreferrer");
      $(el).attr("rel", Array.from(parts).join(" "));
      linksFixed++;
    }
  });
  if (linksFixed > 0) {
    changes.push(`Added rel="noopener noreferrer" to ${linksFixed} external new-tab link(s)`);
  }

  // 6. Add aria-label to empty buttons or links
  let emptyControlsFixed = 0;
  $("button, a[href]").each((_, el) => {
    const text = $(el).text().trim();
    const aria = ($(el).attr("aria-label") || $(el).attr("aria-labelledby") || $(el).attr("title") || "").trim();
    const imgAlt = $(el).find("img[alt]").filter((_, img) => ($(img).attr("alt") || "").trim().length > 0).length > 0;
    const svgTitle = $(el).find("svg title").text().trim().length > 0;
    if (!text && !aria && !imgAlt && !svgTitle) {
      $(el).attr("aria-label", "TODO: describe action");
      emptyControlsFixed++;
    }
  });
  if (emptyControlsFixed > 0) {
    changes.push(`Added aria-label placeholder to ${emptyControlsFixed} unlabeled interactive control(s)`);
  }

  if (changes.length === 0) return source;
  return isFullDocument ? $.html() : $("body").html() ?? $.html();
}

function rewriteCss(source: string, changes: string[]): string {
  let updated = source;
  const focusOutlineRe = /(:focus(?:-visible)?\s*\{[^}]*?)outline\s*:\s*(?:none|0)\s*;?/gi;
  if (focusOutlineRe.test(updated)) {
    updated = updated.replace(
      focusOutlineRe,
      "$1outline: 2px solid currentColor;\n  outline-offset: 2px;"
    );
    changes.push("Replaced removed :focus outline with accessible 2px focus indicator");
  }
  return updated;
}

function rewriteScript(source: string, changes: string[]): string {
  let updated = source;

  // Redact exposed credential-like strings
  const secretRules: Array<{ re: RegExp; label: string }> = [
    { re: /(["'`])(?:sk_live_|sk_test_)[A-Za-z0-9]{12,}\1/g, label: "Stripe-style secret key" },
    { re: /(["'`])AKIA[0-9A-Z]{16}\1/g, label: "AWS access key ID" },
    { re: /(["'`])AIza[0-9A-Za-z_-]{30,}\1/g, label: "Google API key" },
  ];
  for (const rule of secretRules) {
    if (rule.re.test(updated)) {
      updated = updated.replace(rule.re, "process.env.SERVER_ONLY_SECRET /* REDACTED: move to server env */");
      changes.push(`Redacted exposed ${rule.label} and replaced with server environment reference`);
    }
  }

  // Annotate dangerous sinks without breaking runtime syntax
  if (/\.innerHTML\s*=/.test(updated)) {
    updated = updated.replace(
      /([^\n]*\.innerHTML\s*=[^\n]*)/g,
      "// [ReguPulse] Review XSS risk: prefer .textContent or sanitize HTML\n$1"
    );
    changes.push("Annotated direct .innerHTML assignments for XSS sanitization");
  }

  if (/\beval\s*\(/.test(updated)) {
    updated = updated.replace(
      /([^\n]*\beval\s*\([^\n]*)/g,
      "// [ReguPulse] Avoid eval(): replace with JSON.parse() or explicit function lookup\n$1"
    );
    changes.push("Annotated dynamic eval() call for safer replacement");
  }

  return updated;
}

function rewriteJson(source: string, changes: string[]): string {
  try {
    const parsed = JSON.parse(source);
    const formatted = JSON.stringify(parsed, null, 2) + "\n";
    if (formatted !== source) {
      changes.push("Normalized JSON indentation and formatting");
    }
    return formatted;
  } catch {
    return source;
  }
}

function rewriteMarkdown(source: string, changes: string[]): string {
  let updated = source;
  if (!/^#\s+\S/m.test(updated)) {
    updated = `# Document Title\n\n${updated}`;
    changes.push("Added missing level-one Markdown heading");
  }
  const vagueLinkRe = /\[(click here|here|read more|learn more)\](\([^)]+\))/gi;
  if (vagueLinkRe.test(updated)) {
    updated = updated.replace(vagueLinkRe, "[Describe destination]$2");
    changes.push("Replaced generic link text with descriptive placeholder");
  }
  return updated;
}

export function rewriteSourceFile(filename: string, source: string): RewriteOutput {
  const ext = filename.split(".").pop()?.toLowerCase() || "txt";
  const changes: string[] = [];
  let rewritten = source;

  if (["html", "htm"].includes(ext)) {
    rewritten = rewriteHtmlLike(source, changes);
  } else if (ext === "css") {
    rewritten = rewriteCss(source, changes);
  } else if (["js", "jsx", "ts", "tsx"].includes(ext)) {
    rewritten = rewriteScript(source, changes);
  } else if (ext === "json") {
    rewritten = rewriteJson(source, changes);
  } else if (ext === "md") {
    rewritten = rewriteMarkdown(source, changes);
  }

  const patch = buildUnifiedDiff(filename, source, rewritten);
  return {
    rewritten_source: rewritten,
    changes_applied: changes,
    patch,
  };
}
