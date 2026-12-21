import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { isFirebaseConfigured } from "@/lib/firebase/admin";

export const GUEST_COOKIE = "rp_workspace";

/** Identifies an anonymous workspace without creating billing or credit records. */
export async function getGuestWorkspace() {
  const cookieStore = await cookies();
  let token = cookieStore.get(GUEST_COOKIE)?.value;
  if (!token || !/^[a-f0-9]{64}$/.test(token)) {
    token = randomBytes(32).toString("hex");
    cookieStore.set(GUEST_COOKIE, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
    });
  }
  const workspaceId = createHash("sha256").update(token).digest("hex");
  return { workspaceId, cloud: isFirebaseConfigured() };
}
