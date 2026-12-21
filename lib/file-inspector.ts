import type { FileReviewFinding, FileReviewResult, RuleSeverity } from "@/lib/types";

const MAX_FILE_BYTES = 2 * 1024 * 1024;
const SUPPORTED = new Set(["html","htm","css","js","jsx","mjs","cjs","ts","tsx","json","jsonc","md","mdx","txt","py","java","go","rs","php","rb","sh","bash","sql","xml","svg","yaml","yml","toml","ini","conf","env","dockerfile","makefile","gitignore","editorconfig","properties","graphql","gql","lock","vue","svelte","astro","dart","kt","kts","swift","c","h","cpp","hpp","cs","ex","exs","scala","tf","hcl","mod","sum","gradle","csproj","props","targets"]);
const SECRET_PATTERNS = [/(?:sk_live_|sk_test_)[A-Za-z0-9]{12,}/,/AKIA[0-9A-Z]{16}/,/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/,/AIza[0-9A-Za-z_-]{30,}/,/(?:api[_-]?key|client[_-]?secret|access[_-]?token)\s*[:=]\s*["']?[A-Za-z0-9_./+=-]{16,}/i];

export interface ProjectReviewReport {
  results: FileReviewResult[];
  inspectedFiles: number;
  skippedFiles: number;
  findingsCount: number;
  criticalCount: number;
  highCount: number;
  moderateCount: number;
  lowCount: number;
  score: number;
  createdAt: string;
}
type ProjectFileInput = { path: string; content: string };

function makeId() { return globalThis.crypto?.randomUUID?.() ?? (Date.now().toString(36) + Math.random().toString(36).slice(2)); }
function lineAt(source: string, offset: number) { return offset < 0 ? null : source.slice(0, offset).split("\n").length; }
function extOf(path: string) {
  const name = path.split("/").pop()?.toLowerCase() ?? path.toLowerCase();
  if (name === "dockerfile" || name.startsWith("dockerfile.")) return "dockerfile";
  if (name === "makefile") return "makefile";
  if (name === ".gitignore") return "gitignore";
  if (name === ".editorconfig") return "editorconfig";
  if (name.startsWith(".env")) return "env";
  return name.includes(".") ? name.split(".").pop() ?? "txt" : "txt";
}
export function isReviewablePath(path: string) {
  const normalized = path.replace(/\\/g, "/");
  if (!normalized || normalized.startsWith("/") || normalized.split("/").includes("..")) return false;
  if (/(^|\/)(node_modules|\.git|\.next|\.vercel|\.firebase|dist|build|coverage|vendor|\.turbo|\.cache)(\/|$)/i.test(normalized)) return false;
  if (/(^|\/)(\.DS_Store|thumbs\.db)$/i.test(normalized)) return false;
  return SUPPORTED.has(extOf(normalized));
}
function add(findings: FileReviewFinding[], input: Omit<FileReviewFinding, "id">) { findings.push({ id: makeId(), ...input }); }
function attr(tag: string, name: string) {
  const escaped = name.replace(/[.*+?^$\\{}()|[\]]/g, "\\$&");
  const match = new RegExp("\\b" + escaped + "\\s*=\\s*(?:\"([^\"]*)\"|'([^']*)'|([^\\s>]+))", "i").exec(tag);
  return match?.[1] ?? match?.[2] ?? match?.[3] ?? "";
}
function scanHtml(source: string, findings: FileReviewFinding[]) {
  for (const match of source.matchAll(/<img\b[^>]*>/gi)) {
    const tag = match[0];
    if (/\balt\s*=/.test(tag) || /\baria-hidden\s*=\s*["']true["']/i.test(tag)) continue;
    add(findings,{category:"Accessibility",severity:"HIGH",title:"Image is missing alternative text",line:lineAt(source,match.index ?? -1),evidence:tag.slice(0,240),why_it_matters:"Meaningful images need text alternatives so their information is available to people using screen readers or browsing with images disabled.",recommendation:"Add concise alt text for informative images. Use alt=\"\" only for decorative images.",verification_steps:["Decide whether the image conveys information or is decorative.","Add an accurate alt value.","Check the result with a screen reader or with images disabled."],suggested_rewrite:tag.replace(/<img\b/i,'<img alt="TODO: describe this image"')});
  }
  for (const match of source.matchAll(/<(input|select|textarea)\b[^>]*>/gi)) {
    const tag=match[0], type=attr(tag,"type").toLowerCase(), id=attr(tag,"id");
    if (["hidden","submit","button","reset"].includes(type)) continue;
    const escapedId=id.replace(/[.*+?^$\\{}()|[\]]/g,"\\$&");
    const hasLabel=Boolean(attr(tag,"aria-label") || attr(tag,"aria-labelledby") || (id && Array.from(source.matchAll(/<label\b[^>]*>/gi)).some(label => attr(label[0],"for") === id)));
    const before=source.slice(Math.max(0,(match.index ?? 0)-100),match.index ?? 0);
    if(hasLabel || /<label\b[^>]*>\s*$/i.test(before)) continue;
    add(findings,{category:"Accessibility",severity:"HIGH",title:"Form control may have no programmatic label",line:lineAt(source,match.index ?? -1),evidence:tag.slice(0,240),why_it_matters:"A form control without an accessible name can be difficult to understand and operate with screen readers or voice control.",recommendation:"Add a visible label connected with for/id, wrap the control in a label, or provide an appropriate accessible name.",verification_steps:["Locate the control in its form.","Add a meaningful label.","Confirm the name is exposed in the accessibility tree."],suggested_rewrite:'<label for="'+(id || "field-name")+'">Describe this field</label>\n'+tag});
  }
  for (const match of source.matchAll(/<(a|button)\b[^>]*>([\s\S]*?)<\/\1\s*>/gi)) {
    const tag=match[0], inner=match[2].replace(/<[^>]+>/g,"").trim();
    if(inner || attr(tag,"aria-label") || attr(tag,"title") || /\balt\s*=/.test(tag)) continue;
    add(findings,{category:"Accessibility",severity:"HIGH",title:"Interactive element may have no accessible name",line:lineAt(source,match.index ?? -1),evidence:tag.slice(0,240),why_it_matters:"An unnamed link or button gives assistive-technology users no reliable indication of its purpose.",recommendation:"Add meaningful visible text or a concise aria-label that describes the action or destination.",verification_steps:["Inspect the control in the accessibility tree.","Add a meaningful accessible name.","Test with keyboard navigation and a screen reader."],suggested_rewrite:tag.replace(/^<([a-z]+)/i,'<$1 aria-label="TODO: describe this action"')});
  }
  for (const match of source.matchAll(/<a\b[^>]*\btarget\s*=\s*["']_blank["'][^>]*>/gi)) {
    if(/\brel\s*=\s*["'][^"']*\bnoopener\b/i.test(match[0])) continue;
    add(findings,{category:"Security",severity:"MODERATE",title:"New-tab link is missing opener protection",line:lineAt(source,match.index ?? -1),evidence:match[0].slice(0,240),why_it_matters:"A page opened in a new tab should not be able to control the originating page through window.opener.",recommendation:"Add rel=\"noopener noreferrer\" to links that open a new tab.",verification_steps:["Find the link.","Add rel=\"noopener noreferrer\".","Confirm the destination still opens correctly."],suggested_rewrite:match[0].replace(/<a\b/i,'<a rel="noopener noreferrer"')});
  }
  const htmlTag=/<html\b[^>]*>/i.exec(source);
  if(htmlTag && !attr(htmlTag[0],"lang")) add(findings,{category:"Accessibility",severity:"HIGH",title:"HTML document language is missing",line:lineAt(source,htmlTag.index),evidence:htmlTag[0],why_it_matters:"Assistive technology uses the document language to pronounce content correctly.",recommendation:"Set lang on the root html element to the primary language of the page, such as en or hi.",verification_steps:["Confirm the page's primary language.","Add the correct lang value.","Check pronunciation with a screen reader."],suggested_rewrite:htmlTag[0].replace(/>$/,' lang="en">')});
  if(!/<title\b[^>]*>[\s\S]*?\S[\s\S]*?<\/title>/i.test(source)) add(findings,{category:"SEO",severity:"MODERATE",title:"Document title is missing or empty",line:null,evidence:"No non-empty <title> element was detected.",why_it_matters:"A useful page title identifies the page in browser tabs, history, search results and assistive-technology context.",recommendation:"Add a distinct title that accurately describes the page.",verification_steps:["Add a title inside the document head.","Keep it specific to the page.","Reload and check the browser tab."],suggested_rewrite:"<title>Describe this page</title>"});
  const viewport=/<meta\b[^>]*name\s*=\s*["']viewport["'][^>]*>/i.exec(source)?.[0] ?? "";
  if(/user-scalable\s*=\s*(no|0)|maximum-scale\s*=\s*1(?:\.0)?\b/i.test(attr(viewport,"content"))) add(findings,{category:"Accessibility",severity:"HIGH",title:"Viewport settings restrict zoom",line:lineAt(source,source.indexOf(viewport)),evidence:viewport,why_it_matters:"Restricting browser zoom can prevent people with low vision from enlarging page content.",recommendation:"Remove user-scalable=no and restrictive maximum-scale values.",verification_steps:["Update the viewport meta tag.","Test zoom on a mobile device.","Confirm content remains usable at 200% zoom."],suggested_rewrite:'<meta name="viewport" content="width=device-width, initial-scale=1">'});
  if(/(google-analytics|googletagmanager|fbq\s*\(|hotjar|clarity\.ms|tiktok\.com)/i.test(source) && !/(cookie consent|cookie preferences|manage cookies|consent settings)/i.test(source)) add(findings,{category:"Privacy",severity:"MODERATE",title:"Tracking signature found without visible consent wording",line:null,evidence:"A recognised analytics or advertising script signature was found; the value is not proof of unlawful tracking.",why_it_matters:"Some tracking technologies may require a visitor choice before they are activated. A source-only check cannot determine the full consent behaviour.",recommendation:"Review tag loading and confirm non-essential tracking waits for the visitor's required consent choice.",verification_steps:["Open the deployed site in a private browser.","Inspect network requests before accepting optional cookies.","Reject optional tracking and confirm its requests remain blocked."],suggested_rewrite:"Connect non-essential tags to the site's consent flow and verify the network behaviour."});
}
function scanSource(source:string,extension:string,findings:FileReviewFinding[]) {
  if(["html","htm","jsx","tsx","mdx","svg","vue","svelte","astro"].includes(extension) && /<(?:html|img|form|button|input|a)\b/i.test(source)) scanHtml(source,findings);
  const checks:Array<{re:RegExp;title:string;severity:RuleSeverity;detail:string;fix:string;category:FileReviewFinding["category"]}>=[];
  if(["js","jsx","mjs","cjs","ts","tsx"].includes(extension)) checks.push(
    {re:/\beval\s*\(/g,title:"Dynamic eval execution detected",severity:"HIGH",detail:"eval executes a string as code and can turn untrusted input into executable instructions.",fix:"Prefer structured parsing or an explicit function map. Avoid evaluating user-controlled strings.",category:"Security"},
    {re:/\.innerHTML\s*=/g,title:"Direct innerHTML assignment detected",severity:"HIGH",detail:"Writing untrusted content to innerHTML can create a cross-site scripting risk.",fix:"Use textContent for plain text or sanitise trusted rich HTML with a maintained sanitizer.",category:"Security"},
    {re:/dangerouslySetInnerHTML\s*=/g,title:"dangerouslySetInnerHTML usage detected",severity:"MODERATE",detail:"Rendering HTML directly bypasses normal text escaping and requires a trusted sanitisation boundary.",fix:"Avoid raw HTML when possible. If required, sanitise it with a maintained HTML sanitizer before rendering.",category:"Security"},
    {re:/document\.write\s*\(/g,title:"document.write usage detected",severity:"MODERATE",detail:"document.write can replace document content or interfere with page loading.",fix:"Create elements with DOM APIs or render through your framework.",category:"Code quality"},
    {re:/catch\s*\(\s*\w+\s*\)\s*\{\s*\}/g,title:"Empty error handler detected",severity:"LOW",detail:"Silently swallowing errors makes failures difficult to diagnose.",fix:"Handle expected errors explicitly and provide a useful fallback.",category:"Code quality"},
    {re:/mode\s*:\s*["']no-cors["']/g,title:"Fetch request uses no-cors mode",severity:"MODERATE",detail:"no-cors returns an opaque response that JavaScript cannot inspect; it is not a general CORS workaround.",fix:"Configure the destination server's CORS policy and use the default cors mode when a readable response is needed.",category:"Security"}
  );
  if(extension==="py") checks.push(
    {re:/subprocess\.(?:run|Popen|call)\([\s\S]{0,180}?shell\s*=\s*True/g,title:"Shell execution enabled in subprocess call",severity:"HIGH",detail:"Shell execution can turn unsafe string construction into command injection.",fix:"Pass an argument array with shell=False and validate each untrusted argument.",category:"Security"},
    {re:/\bpickle\.loads?\s*\(/g,title:"Python pickle deserialization detected",severity:"HIGH",detail:"Untrusted pickle data can execute arbitrary code during deserialization.",fix:"Never unpickle untrusted data. Prefer JSON or another non-executable data format.",category:"Security"},
    {re:/\byaml\.load\s*\(/g,title:"Potentially unsafe YAML loading detected",severity:"HIGH",detail:"yaml.load can construct arbitrary Python objects depending on the loader.",fix:"Use yaml.safe_load for untrusted YAML and validate the resulting schema.",category:"Security"},
    {re:/\bverify\s*=\s*False\b/g,title:"TLS certificate verification is disabled",severity:"HIGH",detail:"Disabling certificate verification makes HTTPS connections vulnerable to interception.",fix:"Enable certificate verification and configure a trusted CA bundle if necessary.",category:"Security"}
  );
  for(const check of checks){check.re.lastIndex=0;let match:RegExpExecArray|null;while((match=check.re.exec(source))!==null)add(findings,{category:check.category,severity:check.severity,title:check.title,line:lineAt(source,match.index),evidence:match[0].slice(0,240),why_it_matters:check.detail,recommendation:check.fix,verification_steps:["Locate the evidence in the named file.","Apply the safer pattern described above.","Test the affected flow and run the inspection again."],suggested_rewrite:check.fix});}
  if(extension==="css"){
    const patterns=[{re:/:focus(?:-visible)?\s*\{[^}]*outline\s*:\s*(?:none|0)\b/gi,title:"Keyboard focus outline is removed",severity:"HIGH" as RuleSeverity,detail:"Removing focus outlines can make keyboard navigation difficult."},{re:/font-size\s*:\s*(?:[0-9]|1[01])px\b/gi,title:"Very small fixed text size found",severity:"LOW" as RuleSeverity,detail:"Small fixed text can be difficult to read on mobile devices and for visitors with low vision."}];
    for(const check of patterns)for(const match of source.matchAll(check.re))add(findings,{category:"Accessibility",severity:check.severity,title:check.title,line:lineAt(source,match.index??-1),evidence:match[0],why_it_matters:check.detail,recommendation:"Review the selector and provide a visible keyboard focus style or a readable responsive text size.",verification_steps:["Find the affected selector.","Update the declaration without removing access.","Test keyboard focus and a narrow viewport."],suggested_rewrite:check.title.includes("focus")?":focus-visible { outline: 2px solid currentColor; outline-offset: 3px; }":"Use a relative text size and verify readability at 200% zoom."});
  }
  if(["md","mdx","txt"].includes(extension)){
    if(extension!=="txt" && !/^#\s+\S/m.test(source))add(findings,{category:"Content",severity:"LOW",title:"Markdown document has no main heading",line:null,evidence:"No level-one Markdown heading was detected.",why_it_matters:"A main heading helps readers understand and navigate a document.",recommendation:"Add one concise level-one heading and organise later sections with lower heading levels.",verification_steps:["Add a clear title.","Review the heading hierarchy.","Check the document outline in a Markdown preview."],suggested_rewrite:"# Add a clear document title"});
    const vague=/\[(?:click here|here|read more|learn more)\]\([^)]+\)/i.exec(source);
    if(vague)add(findings,{category:"Content",severity:"MODERATE",title:"Link text is too generic",line:lineAt(source,vague.index),evidence:vague[0],why_it_matters:"Generic link labels are hard to understand when read out of context.",recommendation:"Replace the label with a short description of the destination or action.",verification_steps:["Review the destination.","Rename the link so its purpose is clear on its own.","Read the document's links without surrounding paragraphs."],suggested_rewrite:vague[0].replace(/^\[[^\]]+\]/,"[Describe the destination]")});
  }
  for(const pattern of SECRET_PATTERNS){const match=pattern.exec(source);if(match){add(findings,{category:"Security",severity:"CRITICAL",title:"Credential-like value may be exposed in source",line:lineAt(source,match.index),evidence:"A credential-like pattern was found. The matched value is redacted from this report.",why_it_matters:"A credential included in shared source can be copied and abused. Treat a confirmed exposed credential as compromised.",recommendation:"Confirm whether the match is a real secret. Rotate it if real, remove it from source and history, and store replacements in a server-only secret manager.",verification_steps:["Confirm the finding without copying the value into a public issue.","Revoke or rotate a real credential immediately.","Review repository history and deployment logs for exposure."],suggested_rewrite:"Read the secret from a server-only environment variable; never commit the value."});break;}}
  if(extension==="json"){try{JSON.parse(source);}catch(error){add(findings,{category:"Code quality",severity:"HIGH",title:"JSON syntax is invalid",line:null,evidence:error instanceof Error?error.message:"JSON parse failed.",why_it_matters:"Invalid JSON cannot be parsed by applications that depend on this file.",recommendation:"Fix the reported syntax issue and validate the file with a JSON parser.",verification_steps:["Check the parser's line and column.","Review commas, quotes, braces and brackets.","Run the parser again."],suggested_rewrite:null});}}
}
function makeResult(filename:string,source:string):FileReviewResult{
  const extension=extOf(filename);
  if(!SUPPORTED.has(extension))throw new Error("Unsupported source file type.");
  if(new TextEncoder().encode(source).length>MAX_FILE_BYTES)throw new Error("This file is larger than the 2 MB per-file limit.");
  const findings:FileReviewFinding[]=[];scanSource(source,extension,findings);
  const weight=(item:FileReviewFinding)=>item.severity==="CRITICAL"?20:item.severity==="HIGH"?12:item.severity==="MODERATE"?7:3;
  const score=Math.max(0,Math.min(100,100-findings.reduce((sum,item)=>sum+weight(item),0)));
  return{id:makeId(),filename,file_type:extension.toUpperCase(),score,findings,summary:findings.length?findings.length+" potential issue(s) found. Review the evidence and confirm each result in context.":"No issues were detected by the available static rules. This is not proof that the file is issue-free.",created_at:new Date().toISOString()};
}
export function inspectUploadedFile(filename:string,source:string){return makeResult(filename,source);}

function addProjectFinding(findings:FileReviewFinding[],title:string,severity:RuleSeverity,evidence:string,why:string,recommendation:string){
  findings.push({id:makeId(),category:"Code quality",severity,title,line:null,evidence,why_it_matters:why,recommendation,verification_steps:["Review the project-level context.","Apply the recommendation if it matches the project's requirements.","Run the project's tests and build after making changes."],suggested_rewrite:null});
}
function inspectProjectMetadata(files:ProjectFileInput[]){
  const findings:FileReviewFinding[]=[];
  const paths=new Set(files.map(file=>file.path.replace(/\\/g,"/").toLowerCase()));
  const packageFile=files.find(file=>/(^|\/)package\.json$/i.test(file.path));
  const lockNames=["package-lock.json","pnpm-lock.yaml","yarn.lock","bun.lock","bun.lockb","poetry.lock","pdm.lock","uv.lock","requirements.txt","pipfile.lock","cargo.lock","go.sum","composer.lock"];
  if(packageFile){
    try{
      const manifest=JSON.parse(packageFile.content) as {scripts?:Record<string,string>};
      if(!lockNames.some(name=>paths.has(name)||Array.from(paths).some(path=>path.endsWith("/"+name))))addProjectFinding(findings,"Package manifest has no detected lockfile","LOW","package.json exists, but no common package-manager lockfile was found.","Without a lockfile, different installs can resolve different dependency versions and produce inconsistent builds.","Commit the lockfile for the package manager used by this project and use reproducible installs in CI.");
      const scripts=manifest.scripts??{};
      for(const hook of ["preinstall","install","postinstall"])if(scripts[hook])addProjectFinding(findings,'Package lifecycle script "'+hook+'" runs during install',"MODERATE",hook+": "+scripts[hook].slice(0,180),"Lifecycle scripts execute commands during dependency installation and should be reviewed before installing an unfamiliar project.","Keep install hooks minimal, review every command, and avoid downloading or executing unverified remote scripts.");
      if(!scripts.test)addProjectFinding(findings,"No test script is declared in package.json","LOW","The package manifest does not define scripts.test.","Without a standard test command, contributors and CI may not have a consistent way to run automated checks.","Add a test script for the project's chosen test runner, or document the manual verification process.");
    }catch{/* The JSON parser finding already contains the syntax error. */}
  }
  if(!paths.has("readme.md")&&!Array.from(paths).some(path=>path.endsWith("/readme.md")))addProjectFinding(findings,"Project README was not detected","LOW","No README.md was found in the inspected files.","A project overview helps users install, configure, run and contribute safely.","Add a README with purpose, setup, configuration, usage, limitations and contribution instructions.");
  if(!paths.has("license")&&!Array.from(paths).some(path=>/(^|\/)license(?:\.md|\.txt)?$/.test(path)))addProjectFinding(findings,"Open-source license file was not detected","MODERATE","No common LICENSE file was found.","A public repository without a clear license does not clearly grant permission to reuse, modify or redistribute its code.","Choose a license that matches the project's intent and add its complete text as LICENSE.");
  for(const file of files){
    const path=file.path.replace(/\\/g,"/").toLowerCase();
    if(path.includes(".github/workflows/")){
      if(/^\s*permissions\s*:\s*write-all\b/m.test(file.content))addProjectFinding(findings,"GitHub Actions workflow grants write-all permissions","HIGH",file.path+": permissions: write-all","Broad workflow tokens increase the impact of a compromised action or workflow step.","Grant only the minimum permissions required by each job, such as contents: read.");
      if(/^\s*pull_request_target\s*:/m.test(file.content)&&/actions\/checkout@/i.test(file.content))addProjectFinding(findings,"Review checkout behaviour in pull_request_target workflow","HIGH",file.path+" uses pull_request_target and actions/checkout.","This event runs with elevated base-repository privileges; checking out and executing untrusted pull-request code can expose secrets or write permissions.","Do not execute fork-controlled code in pull_request_target workflows. Keep privileged jobs separate and use read-only permissions.");
      for(const match of file.content.matchAll(/^\s*uses:\s*([A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+)@(v\d+|main|master)\s*$/gm))addProjectFinding(findings,"GitHub Action is referenced by a movable tag","LOW",match[1]+"@"+match[2]+" in "+file.path,"A mutable tag can change without a commit in your repository, making builds less reproducible.","For stronger supply-chain integrity, pin third-party actions to a reviewed full commit SHA and add a version comment.");
    }
    if(/(^|\/)dockerfile$/i.test(path)){
      if(!/^\s*USER\s+\S+/im.test(file.content))addProjectFinding(findings,"Dockerfile does not declare a non-root runtime user","MODERATE",file.path,"Containers that run as root increase the impact of an application compromise.","Create an unprivileged user and add a USER instruction for the runtime stage where compatible.");
      if(/^\s*FROM\s+\S+:latest\b/im.test(file.content))addProjectFinding(findings,"Docker image uses a floating latest tag","LOW",file.path,"A floating base-image tag can change between builds and make deployments less reproducible.","Pin a deliberate image version or digest and update it through a reviewed maintenance process.");
    }
  }
  return findings;
}
export function inspectProjectFiles(files:ProjectFileInput[],skippedFiles=0):ProjectReviewReport{
  const results:FileReviewResult[]=[];let skipped=skippedFiles;
  for(const file of files){if(!isReviewablePath(file.path)){skipped++;continue;}try{results.push(makeResult(file.path,file.content));}catch{skipped++;}}
  const projectFindings=inspectProjectMetadata(files);
  if(projectFindings.length){const weight=(item:FileReviewFinding)=>item.severity==="CRITICAL"?20:item.severity==="HIGH"?12:item.severity==="MODERATE"?7:3;results.unshift({id:makeId(),filename:"Project-wide checks",file_type:"PROJECT",score:Math.max(0,100-projectFindings.reduce((sum,item)=>sum+weight(item),0)),findings:projectFindings,summary:projectFindings.length+" project-level configuration or maintenance finding(s) need review.",created_at:new Date().toISOString()});}
  const findings=results.flatMap(result=>result.findings);
  const count=(severity:RuleSeverity)=>findings.filter(item=>item.severity===severity).length;
  const criticalCount=count("CRITICAL"),highCount=count("HIGH"),moderateCount=count("MODERATE"),lowCount=count("LOW");
  const totalPenalty=findings.reduce((sum,item)=>sum+(item.severity==="CRITICAL"?20:item.severity==="HIGH"?12:item.severity==="MODERATE"?7:3),0);
  const score=findings.length?Math.max(0,Math.round(100-totalPenalty/Math.max(1,files.length))):100;
  return{results,inspectedFiles:results.filter(result=>result.file_type!=="PROJECT").length,skippedFiles:skipped,findingsCount:findings.length,criticalCount,highCount,moderateCount,lowCount,score,createdAt:new Date().toISOString()};
}
