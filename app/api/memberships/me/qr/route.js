import QRCode from "qrcode";
import { cookies } from "next/headers";
import { getAuthFromCookieStore } from "@/lib/auth";
import { getActiveMembership } from "@/lib/membership";

// PNG QR encoding the user's active membership code. Any partner's scanner can
// read this to check the member in at their gym (subject to capacity).
export async function GET() {
  const cookieStore = await cookies();
  const auth = await getAuthFromCookieStore(cookieStore, "user");
  if (!auth) return Response.json({ error: "Not authenticated" }, { status: 401 });

  const membership = await getActiveMembership(auth.id);
  if (!membership) return Response.json({ error: "No active membership" }, { status: 404 });

  const buffer = await QRCode.toBuffer(membership.membership_code, { type: "png", margin: 1, width: 512 });
  return new Response(buffer, {
    headers: { "Content-Type": "image/png", "Cache-Control": "private, no-store" },
  });
}
