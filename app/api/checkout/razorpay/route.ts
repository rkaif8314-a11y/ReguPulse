import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// ReguPulse is free forever. Paid checkout is intentionally disabled.
export async function POST() {
  return NextResponse.json({ error: "ReguPulse does not offer paid plans. Every feature is free." }, { status: 410 });
}
