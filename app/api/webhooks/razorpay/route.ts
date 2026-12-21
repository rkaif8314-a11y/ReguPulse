import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// No subscriptions are sold or processed by ReguPulse.
export async function POST() {
  return NextResponse.json({ error: "Subscription billing has been permanently disabled." }, { status: 410 });
}
