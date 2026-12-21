import { NextResponse } from "next/server";
import { getGuestWorkspace } from "@/lib/firebase/guest";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const context = await getGuestWorkspace();
  return NextResponse.json({
    mode: context.cloud ? "cloud" : "local",
    workspaceId: context.workspaceId,
    access: "free",
    billingEnabled: false,
    creditsEnabled: false,
    features: {
      websiteScans: "free",
      wholeProjectInspection: "free",
      sourceFileInspection: "free",
      reports: "free",
      subscriptions: false,
    },
  }, { headers: { "Cache-Control": "no-store" } });
}
