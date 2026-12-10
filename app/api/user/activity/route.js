import { cookies } from "next/headers";
import { getAuthFromCookieStore } from "@/lib/auth";
import { query } from "@/lib/db";

// A unified recent-activity feed: bookings, event registrations, and membership
// purchases, merged and sorted by time — "what have I done on Striveo lately".
export async function GET() {
  const cookieStore = await cookies();
  const auth = await getAuthFromCookieStore(cookieStore, "user");
  if (!auth) return Response.json({ error: "Not authenticated" }, { status: 401 });

  const [bookings, registrations, memberships] = await Promise.all([
    query(
      `SELECT b.id, b.booking_code, b.status, b.checked_in_at, b.created_at, b.booking_date,
              pl.name AS listing_name
       FROM bookings b JOIN partner_listings pl ON pl.id = b.listing_id
       WHERE b.user_id = ? ORDER BY b.created_at DESC LIMIT 15`,
      [auth.id]
    ),
    query(
      `SELECT r.id, r.registration_code, r.status, r.checked_in_at, r.created_at,
              e.name AS event_name
       FROM event_registrations r JOIN events e ON e.id = r.event_id
       WHERE r.user_id = ? ORDER BY r.created_at DESC LIMIT 15`,
      [auth.id]
    ),
    query(
      `SELECT id, plan_name, price, created_at FROM user_memberships WHERE user_id = ? ORDER BY created_at DESC LIMIT 10`,
      [auth.id]
    ),
  ]);

  const activity = [
    ...bookings.flatMap((b) => {
      const items = [{ type: "booking_created", time: b.created_at, title: `Booked ${b.listing_name}`, subtitle: `${b.booking_code} · ${b.booking_date}` }];
      if (b.checked_in_at) items.push({ type: "checked_in", time: b.checked_in_at, title: `Checked in at ${b.listing_name}`, subtitle: b.booking_code });
      if (b.status === "cancelled") items.push({ type: "booking_cancelled", time: b.created_at, title: `Cancelled booking at ${b.listing_name}`, subtitle: b.booking_code });
      return items;
    }),
    ...registrations.flatMap((r) => {
      const items = [{ type: "event_registered", time: r.created_at, title: `Registered for ${r.event_name}`, subtitle: r.registration_code }];
      if (r.checked_in_at) items.push({ type: "event_checked_in", time: r.checked_in_at, title: `Checked in at ${r.event_name}`, subtitle: r.registration_code });
      return items;
    }),
    ...memberships.map((m) => ({
      type: "membership_purchased",
      time: m.created_at,
      title: `Got ${m.plan_name} membership`,
      subtitle: `₹${Number(m.price).toLocaleString()}`,
    })),
  ].sort((a, b) => new Date(b.time) - new Date(a.time)).slice(0, 30);

  return Response.json({ activity });
}
