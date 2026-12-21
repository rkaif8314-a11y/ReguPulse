import { NextRequest, NextResponse } from "next/server";
import { getAdminDb, isFirebaseConfigured } from "@/lib/firebase/admin";
import { getGuestWorkspace } from "@/lib/firebase/guest";
import { inspectUploadedFile, MAX_UPLOAD_BYTES } from "@/lib/file-inspector";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const context = await getGuestWorkspace();
  try {
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) return NextResponse.json({ error: "Choose a file to inspect." }, { status: 400 });
    if (file.size > MAX_UPLOAD_BYTES) return NextResponse.json({ error: "The file must be 2 MB or smaller." }, { status: 413 });
    if (!file.name || file.name.length > 180) return NextResponse.json({ error: "The file name is invalid." }, { status: 400 });
    const source = await file.text();
    if (!source.trim()) return NextResponse.json({ error: "The selected file is empty." }, { status: 400 });

    // File inspection is free; size and file-type validation remain enforced.
    const result = inspectUploadedFile(file.name, source);
    if (context.cloud && isFirebaseConfigured()) {
      const db = getAdminDb();
      const reviewRef = db.collection("file_reviews").doc();
      await reviewRef.set({ ...result, workspace_id: context.workspaceId });
      return NextResponse.json({ result: { ...result, id: reviewRef.id }, mode: "cloud", access: "free" }, { status: 201 });
    }

    return NextResponse.json({ result, mode: "local", access: "free" }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "The file could not be inspected." }, { status: 422 });
  }
}
