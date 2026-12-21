"use client";

import { useState } from "react";
import { Code2, Globe2, LockKeyhole } from "lucide-react";
import { FileReviewTool } from "@/components/file-review-tool";
import { ScannerForm } from "@/components/scanner-form";

type Mode = "project" | "website";

export function ReviewWorkbench() {
  const [mode,setMode] = useState<Mode>("project");
  return <div className="rounded-2xl border border-stone-200 bg-[#F7F7F5] p-4 shadow-sm sm:p-6">
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div><p className="font-mono text-[10px] font-bold uppercase tracking-[0.17em] text-emerald-900">Review workbench</p><h2 className="mt-2 text-2xl font-normal text-slate-900 sm:text-3xl" style={{fontFamily:"var(--font-serif), Georgia, serif"}}>What would you like to inspect?</h2><p className="mt-1 text-xs leading-5 text-stone-500">Choose a complete codebase review or a public website review.</p></div>
      <div className="flex items-center gap-1.5 text-[10px] font-medium text-stone-500"><LockKeyhole className="h-3.5 w-3.5"/>No account · No payment · No API key</div>
    </div>
    <div role="tablist" aria-label="Review type" className="mt-5 grid grid-cols-2 gap-2 rounded-xl border border-stone-200 bg-white p-1.5">
      <button id="project-tab" type="button" role="tab" aria-selected={mode==="project"} aria-controls="project-panel" onClick={()=>setMode("project")} className={"flex min-h-14 items-center gap-3 rounded-lg px-3 py-3 text-left transition sm:px-4 "+(mode==="project"?"bg-slate-900 text-white shadow-sm":"text-stone-600 hover:bg-stone-50 hover:text-slate-900")}><Code2 className="h-5 w-5 shrink-0"/><span><b className="block text-xs">Project code</b><small className={"mt-1 block text-[10px] "+(mode==="project"?"text-stone-300":"text-stone-500")}>ZIP · folder · files</small></span></button>
      <button id="website-tab" type="button" role="tab" aria-selected={mode==="website"} aria-controls="website-panel" onClick={()=>setMode("website")} className={"flex min-h-14 items-center gap-3 rounded-lg px-3 py-3 text-left transition sm:px-4 "+(mode==="website"?"bg-slate-900 text-white shadow-sm":"text-stone-600 hover:bg-stone-50 hover:text-slate-900")}><Globe2 className="h-5 w-5 shrink-0"/><span><b className="block text-xs">Website URL</b><small className={"mt-1 block text-[10px] "+(mode==="website"?"text-stone-300":"text-stone-500")}>Public page · 30 checks</small></span></button>
    </div>
    {mode==="project" ? <div id="project-panel" role="tabpanel" aria-labelledby="project-tab" className="mt-4"><FileReviewTool/></div> : <div id="website-panel" role="tabpanel" aria-labelledby="website-tab" className="mt-4 rounded-2xl border border-stone-200 bg-white p-5 sm:p-7"><div className="mb-5"><div className="flex items-center gap-2 text-emerald-900"><Globe2 className="h-4 w-4"/><span className="font-mono text-[10px] font-bold uppercase tracking-wider">Public website snapshot</span></div><h3 className="mt-2 text-xl font-medium text-slate-900" style={{fontFamily:"var(--font-serif), Georgia, serif"}}>Review a live website.</h3><p className="mt-1 text-xs leading-6 text-stone-500">Checks one public page and its response headers across accessibility, privacy, security and general quality. This is not a full site crawl.</p></div><ScannerForm/><p className="mt-3 text-[10px] leading-5 text-stone-500">For this mode, ReguPulse's server requests the public URL to inspect the page. Your private project source files are not involved.</p></div>}
  </div>;
}
