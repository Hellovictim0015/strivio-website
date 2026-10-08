import { cookies } from "next/headers";
import { getAuthFromCookieStore } from "@/lib/auth";
import { query } from "@/lib/db";
import { getActiveMembership } from "@/lib/membership";

export async function GET() {
  const cookieStore = await cookies();
  const auth = await getAuthFromCookieStore(cookieStore, "user");
  if (!auth) return Response.json({ error: "Not authenticated" }, { status: 401 });

  const active = await getActiveMembership(auth.id);
  const history = await query(
    "SELECT * FROM user_memberships WHERE user_id = ? ORDER BY created_at DESC LIMIT 10",
    [auth.id]
  );

  return Response.json({ membership: active, history });
}
