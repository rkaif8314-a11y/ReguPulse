"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Archive, CheckCircle2, Clipboard, Download, FileCode2, FolderOpen, Loader2, LockKeyhole, ShieldAlert, UploadCloud } from "lucide-react";
import { inspectProjectFiles, isReviewablePath, type ProjectReviewReport } from "@/lib/file-inspector";
import { readZipProject } from "@/lib/project-archive";
import type { FileReviewFinding, RuleSeverity } from "@/lib/types";

type Filter = "ALL" | RuleSeverity;
const FILTERS: Filter[] = ["ALL","CRITICAL","HIGH","MODERATE","LOW"];

function buildMarkdown(report:ProjectReviewReport){
  const lines=["# ReguPulse project inspection","Generated: "+report.createdAt,"Files inspected: "+report.inspectedFiles,"Files skipped: "+report.skippedFiles,"Project score: "+report.score+"/100","Findings: "+report.findingsCount+" · Critical "+report.criticalCount+" · High "+report.highCount+" · Moderate "+report.moderateCount+" · Low "+report.lowCount,"","> Static source review only. Findings need human confirmation; this report is not a penetration test, legal opinion or compliance certification.",""];
  for(const result of report.results){
    lines.push("## "+result.filename,"Score: "+result.score+"/100 · "+result.findings.length+" finding(s)","");
    result.findings.forEach((item,index)=>{
      lines.push("### "+(index+1)+". ["+item.severity+"] "+item.title,"Category: "+item.category+" · Line: "+(item.line??"Not available"),"","Evidence: "+item.evidence,"","Why it matters: "+item.why_it_matters,"","Recommendation: "+item.recommendation,"","Verification steps:",...item.verification_steps.map(step=>"- "+step),"");
    });
  }
  return lines.join("\n");
}
function fixPrompt(report:ProjectReviewReport){
  const items=report.results.flatMap(result=>result.findings.map(item=>({path:result.filename,item})));
  const lines=["Act as a senior engineer reviewing this project. Fix the confirmed findings below.","","Rules:","- Inspect the named file and confirm each finding before changing code.","- Do not invent missing context or apply blind global replacements.","- Preserve existing architecture, behaviour and design unless a change is necessary.","- Fix critical and high-severity security issues first.","- Add or update tests for each meaningful fix.","- Never print, copy or commit secrets. If a secret is real, explain how to rotate it.","- Show a concise summary of each changed file and the verification commands.",""];
  items.forEach(({path,item},index)=>lines.push((index+1)+". ["+item.severity+"] "+path+(item.line?":"+item.line:"")+" — "+item.title+"\nEvidence: "+item.evidence+"\nWhy: "+item.why_it_matters+"\nRecommendation: "+item.recommendation));
  return lines.join("\n\n");
}
function downloadText(name:string,content:string,type:string){
  const url=URL.createObjectURL(new Blob([content],{type}));
  const anchor=document.createElement("a");anchor.href=url;anchor.download=name;anchor.click();URL.revokeObjectURL(url);
}
function FindingCard({item}:{item:FileReviewFinding}){
  const tone=item.severity==="CRITICAL"||item.severity==="HIGH"?"border-red-200 bg-red-50 text-red-800":item.severity==="MODERATE"?"border-amber-200 bg-amber-50 text-amber-900":"border-stone-200 bg-stone-100 text-stone-700";
  return <article className="rounded-xl border border-stone-200 bg-white p-4">
    <div className="flex flex-wrap items-center gap-2"><span className={"rounded-full border px-2 py-1 font-mono text-[10px] font-bold tracking-wide "+tone}>{item.severity}</span><span className="text-[11px] text-stone-500">{item.category}{item.line?" · line "+item.line:""}</span></div>
    <h5 className="mt-2 text-sm font-semibold text-slate-900">{item.title}</h5>
    <p className="mt-2 text-xs leading-6 text-stone-600">{item.why_it_matters}</p>
    <div className="mt-3 rounded-lg border border-stone-200 bg-[#F7F7F5] p-3"><p className="font-mono text-[10px] font-bold uppercase tracking-wider text-stone-500">Evidence</p><pre className="mt-1 whitespace-pre-wrap break-words font-mono text-[11px] leading-5 text-stone-700">{item.evidence}</pre></div>
    <p className="mt-3 text-xs leading-6 text-slate-800"><b>Recommended change:</b> {item.recommendation}</p>
    <details className="mt-3"><summary className="cursor-pointer text-xs font-semibold text-emerald-900">Verification steps</summary><ol className="mt-2 list-decimal space-y-1 pl-4 text-xs leading-5 text-stone-600">{item.verification_steps.map(step=><li key={step}>{step}</li>)}</ol></details>
    {item.suggested_rewrite&&<details className="mt-2"><summary className="cursor-pointer text-xs font-semibold text-emerald-900">Suggested rewrite / remediation note</summary><pre className="mt-2 overflow-x-auto whitespace-pre-wrap rounded-lg bg-slate-950 p-3 font-mono text-[11px] leading-5 text-emerald-100">{item.suggested_rewrite}</pre></details>}
  </article>;
}

export function FileReviewTool(){
  const zipRef=useRef<HTMLInputElement>(null),folderRef=useRef<HTMLInputElement>(null),filesRef=useRef<HTMLInputElement>(null);
  useEffect(()=>{folderRef.current?.setAttribute("webkitdirectory","");},[]);
  const [report,setReport]=useState<ProjectReviewReport|null>(null);
  const [busy,setBusy]=useState(false),[dragging,setDragging]=useState(false),[note,setNote]=useState("");
  const [filter,setFilter]=useState<Filter>("ALL"),[copied,setCopied]=useState(false);

  async function inspectSelection(selection:FileList|File[]){
    const selected=Array.from(selection);if(!selected.length)return;
    setBusy(true);setNote("Reading project files locally…");setReport(null);setFilter("ALL");
    try{
      let projectFiles:Array<{path:string;content:string}>=[];let skipped=0;
      if(selected.length===1&&/\.zip$/i.test(selected[0].name)){
        const archive=await readZipProject(selected[0]);projectFiles=archive.files;skipped=archive.skippedFiles;
      }else{
        const candidates=selected.filter(file=>isReviewablePath(file.webkitRelativePath||file.name));skipped=selected.length-candidates.length;
        if(candidates.length>500)throw new Error("Select at most 500 supported source files at a time.");
        const readable:File[]=[];let totalBytes=0;
        for(const file of candidates){if(file.size>2*1024*1024){skipped++;continue;}totalBytes+=file.size;if(totalBytes>30*1024*1024)throw new Error("The selected project exceeds the 30 MB total source limit.");readable.push(file);}
        projectFiles=await Promise.all(readable.map(async file=>({path:file.webkitRelativePath||file.name,content:await file.text()})));
      }
      if(!projectFiles.length)throw new Error("No supported source or project files were found. Try a ZIP or select the project folder.");
      const next=inspectProjectFiles(projectFiles,skipped);setReport(next);
      setNote("Inspection complete · "+next.inspectedFiles+" files checked · "+next.skippedFiles+" skipped");
    }catch(error){setNote(error instanceof Error?error.message:"The project could not be inspected.");}
    finally{setBusy(false);}
  }
  const visibleResults=useMemo(()=>{
    if(!report)return[];
    return report.results.map(result=>({...result,findings:filter==="ALL"?result.findings:result.findings.filter(item=>item.severity===filter)})).filter(result=>result.findings.length||filter==="ALL");
  },[report,filter]);
  async function copyFixPrompt(){
    if(!report)return;
    try{await navigator.clipboard.writeText(fixPrompt(report));setCopied(true);window.setTimeout(()=>setCopied(false),1800);}
    catch{setNote("Clipboard access is unavailable. Download the Markdown report instead.");}
  }
  const counts:Record<Filter,number>={ALL:report?.findingsCount??0,CRITICAL:report?.criticalCount??0,HIGH:report?.highCount??0,MODERATE:report?.moderateCount??0,LOW:report?.lowCount??0};

  return <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm">
    <div className="border-b border-stone-200 p-5 sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-2xl"><div className="flex items-center gap-2 text-emerald-900"><FileCode2 className="h-4 w-4"/><span className="font-mono text-[11px] font-bold uppercase tracking-[0.17em]">Private project inspector</span></div><h3 className="mt-3 text-2xl font-normal text-slate-900" style={{fontFamily:"var(--font-serif), Georgia, serif"}}>Review the whole project, not just one file.</h3><p className="mt-2 text-sm leading-6 text-stone-600">Choose a ZIP archive, a complete project folder or individual source files. ReguPulse checks source patterns, project configuration, dependency manifests, GitHub Actions workflows and common security and accessibility risks.</p></div>
        <span className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 font-mono text-[10px] font-bold uppercase tracking-wider text-emerald-900">Free · Open source</span>
      </div>
      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        <button type="button" onClick={()=>zipRef.current?.click()} disabled={busy} className="flex items-center gap-3 rounded-xl border border-stone-200 bg-[#F7F7F5] p-4 text-left transition hover:border-emerald-700 hover:bg-emerald-50 disabled:opacity-50"><Archive className="h-5 w-5 shrink-0 text-emerald-900"/><span><b className="block text-xs text-slate-900">Upload project ZIP</b><small className="mt-1 block text-[11px] text-stone-500">Best for complete projects</small></span></button>
        <button type="button" onClick={()=>folderRef.current?.click()} disabled={busy} className="flex items-center gap-3 rounded-xl border border-stone-200 bg-[#F7F7F5] p-4 text-left transition hover:border-emerald-700 hover:bg-emerald-50 disabled:opacity-50"><FolderOpen className="h-5 w-5 shrink-0 text-emerald-900"/><span><b className="block text-xs text-slate-900">Select project folder</b><small className="mt-1 block text-[11px] text-stone-500">Desktop browsers</small></span></button>
        <button type="button" onClick={()=>filesRef.current?.click()} disabled={busy} className="flex items-center gap-3 rounded-xl border border-stone-200 bg-[#F7F7F5] p-4 text-left transition hover:border-emerald-700 hover:bg-emerald-50 disabled:opacity-50"><FileCode2 className="h-5 w-5 shrink-0 text-emerald-900"/><span><b className="block text-xs text-slate-900">Choose individual files</b><small className="mt-1 block text-[11px] text-stone-500">For focused reviews</small></span></button>
      </div>
      <input ref={zipRef} type="file" accept=".zip,application/zip" className="hidden" onChange={event=>{if(event.target.files)void inspectSelection(event.target.files);event.currentTarget.value="";}}/>
      <input ref={folderRef} type="file" multiple className="hidden" onChange={event=>{if(event.target.files)void inspectSelection(event.target.files);event.currentTarget.value="";}}/>
      <input ref={filesRef} type="file" multiple className="hidden" accept=".html,.htm,.css,.js,.jsx,.mjs,.cjs,.ts,.tsx,.json,.md,.mdx,.txt,.py,.java,.go,.rs,.php,.rb,.sh,.sql,.xml,.svg,.yaml,.yml,.toml,.ini,.conf,.env,.graphql,.gql,.gradle,.mod,.sum,.tf,.hcl,.csproj,.props,.targets" onChange={event=>{if(event.target.files)void inspectSelection(event.target.files);event.currentTarget.value="";}}/>
      <div ref={element=>{if(element){element.ondragover=event=>{event.preventDefault();setDragging(true);};element.ondragleave=()=>setDragging(false);element.ondrop=event=>{event.preventDefault();setDragging(false);if(event.dataTransfer?.files)void inspectSelection(event.dataTransfer.files);};}}} className={"mt-3 flex min-h-24 items-center justify-center gap-3 rounded-xl border border-dashed px-4 py-5 text-center transition "+(dragging?"border-emerald-700 bg-emerald-50":"border-stone-300 bg-white")}>
        {busy?<Loader2 className="h-5 w-5 animate-spin text-emerald-900"/>:<UploadCloud className="h-5 w-5 text-stone-500"/>}
        <div><p className="text-xs font-semibold text-slate-900">{busy?"Inspecting your project…":"Or drop a ZIP archive or source files here"}</p><p className="mt-1 text-[11px] text-stone-500">Up to 500 files · 2 MB per text file · 30 MB uncompressed project data</p></div>
      </div>
      <div className="mt-3 flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50/70 p-3"><LockKeyhole className="mt-0.5 h-4 w-4 shrink-0 text-emerald-900"/><p className="text-[11px] leading-5 text-emerald-950"><b>Private by design:</b> source files are read and analysed in this browser. They are not sent to ReguPulse servers, stored in a cloud workspace or sent to an AI provider. Excluded folders include node_modules, .git, build and cache directories.</p></div>
      <p role="status" aria-live="polite" className="mt-3 text-xs text-stone-500">{note||"No source files are modified. No account, subscription, credits or API key required."}</p>
    </div>
    {report&&<div className="p-5 sm:p-7">
      <div className="flex flex-wrap items-end justify-between gap-4"><div><p className="font-mono text-[10px] font-bold uppercase tracking-[0.17em] text-emerald-900">Project inspection report</p><h4 className="mt-2 text-2xl font-normal text-slate-900" style={{fontFamily:"var(--font-serif), Georgia, serif"}}>Your codebase at a glance</h4><p className="mt-1 text-xs text-stone-500">{report.inspectedFiles} files inspected · {report.skippedFiles} skipped · {new Date(report.createdAt).toLocaleString()}</p></div><div className="flex flex-wrap gap-2"><button onClick={()=>downloadText("regupulse-project-review.md",buildMarkdown(report),"text/markdown;charset=utf-8")} className="inline-flex items-center gap-2 rounded-lg border border-stone-300 px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-stone-50"><Download className="h-3.5 w-3.5"/>Markdown</button><button onClick={()=>downloadText("regupulse-project-review.json",JSON.stringify(report,null,2),"application/json")} className="inline-flex items-center gap-2 rounded-lg border border-stone-300 px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-stone-50"><Download className="h-3.5 w-3.5"/>JSON</button></div></div>
      <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-5">
        <div className="rounded-xl border border-stone-200 bg-[#F7F7F5] p-3"><span className="text-[10px] font-semibold uppercase tracking-wider text-stone-500">Project score</span><b className="mt-1 block text-2xl text-slate-900">{report.score}<small className="ml-1 text-xs font-normal text-stone-500">/100</small></b></div>
        <div className="rounded-xl border border-red-100 bg-red-50 p-3"><span className="text-[10px] font-semibold uppercase tracking-wider text-red-700">Critical</span><b className="mt-1 block text-2xl text-red-900">{report.criticalCount}</b></div>
        <div className="rounded-xl border border-orange-100 bg-orange-50 p-3"><span className="text-[10px] font-semibold uppercase tracking-wider text-orange-800">High</span><b className="mt-1 block text-2xl text-orange-950">{report.highCount}</b></div>
        <div className="rounded-xl border border-amber-100 bg-amber-50 p-3"><span className="text-[10px] font-semibold uppercase tracking-wider text-amber-800">Moderate</span><b className="mt-1 block text-2xl text-amber-950">{report.moderateCount}</b></div>
        <div className="rounded-xl border border-stone-200 bg-stone-100 p-3"><span className="text-[10px] font-semibold uppercase tracking-wider text-stone-600">Low</span><b className="mt-1 block text-2xl text-slate-900">{report.lowCount}</b></div>
      </div>
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 pb-3"><div className="flex flex-wrap gap-1.5">{FILTERS.map(value=><button key={value} onClick={()=>setFilter(value)} aria-pressed={filter===value} className={"rounded-full border px-3 py-1.5 font-mono text-[10px] font-bold transition "+(filter===value?"border-slate-900 bg-slate-900 text-white":"border-stone-300 text-stone-600 hover:border-stone-500")}>{value==="ALL"?"All findings ("+counts[value]+")":value+" ("+counts[value]+")"}</button>)}</div><button onClick={()=>void copyFixPrompt()} className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-900 hover:underline"><Clipboard className="h-3.5 w-3.5"/>{copied?"Copied fix brief":"Copy remediation brief"}</button></div>
      {report.findingsCount===0&&<p className="mt-5 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs leading-6 text-emerald-950"><CheckCircle2 className="h-4 w-4 shrink-0"/>No issues were detected by the current static rules. This does not prove the project is secure, accessible or error-free.</p>}
      <div className="mt-4 space-y-3">{visibleResults.map(result=><details key={result.id} open={result.filename==="Project-wide checks"||undefined} className="rounded-xl border border-stone-200 bg-[#FCFCFA]">
        <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-3 p-4"><span className="min-w-0"><b className="block break-all text-xs text-slate-900">{result.filename}</b><small className="mt-1 block text-[11px] text-stone-500">{result.file_type} · {result.findings.length} finding(s)</small></span><span className="shrink-0 font-mono text-xs font-bold text-emerald-900">{result.score}/100</span></summary>
        <div className="space-y-3 border-t border-stone-200 p-3 sm:p-4">{result.findings.length?result.findings.map(item=><FindingCard key={item.id} item={item}/>):<p className="p-3 text-xs text-stone-500">No findings for this file under the current rules.</p>}</div>
      </details>)}</div>
      <p className="mt-5 flex items-start gap-2 border-t border-stone-200 pt-4 text-[11px] leading-5 text-stone-500"><ShieldAlert className="mt-0.5 h-4 w-4 shrink-0"/>Static analysis is a first-pass review. It cannot prove absence of vulnerabilities, run your app, resolve every dependency advisory or replace manual review, tests, threat modelling and runtime security testing.</p>
    </div>}
  </div>;
}
