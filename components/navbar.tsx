import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";

export function Navbar() {
  return (
    <header className="no-print sticky top-0 z-40 border-b border-[#DDDAD0] bg-[#F5F4EF]/95 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="flex h-7 w-7 items-center justify-center rounded-sm bg-[#141619] text-[#F5F4EF]">
            <ShieldCheck className="h-4 w-4" />
          </div>
          <span className="text-sm font-semibold tracking-tight text-[#141619]">
            ReguPulse
          </span>
        </Link>
        <nav className="flex items-center gap-3 sm:gap-5">
          <Link
            href="/#coverage"
            className="hidden text-xs font-medium text-[#575B62] transition hover:text-[#141619] sm:inline-block"
          >
            Checks
          </Link>
          <Link
            href="/#file-tool"
            className="hidden text-xs font-medium text-[#575B62] transition hover:text-[#141619] sm:inline-block"
          >
            Code Rewriter
          </Link>
          <Link
            href="/pricing"
            className="text-xs font-medium text-[#575B62] transition hover:text-[#141619]"
          >
            Pricing
          </Link>
          <Link href="/dashboard">
            <Button size="sm" variant="outline" className="rounded-sm border-[#CBC7BC] bg-white text-[#141619] hover:bg-[#ECEAE2]">
              Workspace
            </Button>
          </Link>
          <Link href="/#scanner">
            <Button size="sm" className="rounded-sm bg-[#164E38] text-white hover:bg-[#113D2B]">
              Run Audit
            </Button>
          </Link>
        </nav>
      </div>
    </header>
  );
}
