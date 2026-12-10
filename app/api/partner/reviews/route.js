import { cookies } from "next/headers";
import { getAuthFromCookieStore } from "@/lib/auth";
import { query } from "@/lib/db";

// A partner sees what customers said about their gym(s) and about them as the owner.
export async function GET() {
  const cookieStore = await cookies();
  const auth = await getAuthFromCookieStore(cookieStore, "partner");
  if (!auth) return Response.json({ error: "Not authenticated" }, { status: 401 });

  const reviews = await query(
    `SELECT r.id, r.target, r.rating, r.comment, r.created_at, pl.name AS listing_name,
            COALESCE(u.name, SUBSTRING_INDEX(u.email, '@', 1)) AS user_name
     FROM reviews r
     JOIN partner_listings pl ON pl.id = r.listing_id
     JOIN users u ON u.id = r.user_id
     WHERE r.partner_id = ? ORDER BY r.created_at DESC LIMIT 200`,
    [auth.id]
  );

  const avg = (rows) => (rows.length ? Math.round((rows.reduce((t, r) => t + r.rating, 0) / rows.length) * 10) / 10 : null);
  const gym = reviews.filter((r) => r.target === "gym");
  const owner = reviews.filter((r) => r.target === "owner");
  return Response.json({ reviews, gymAvg: avg(gym), gymCount: gym.length, ownerAvg: avg(owner), ownerCount: owner.length });
}
