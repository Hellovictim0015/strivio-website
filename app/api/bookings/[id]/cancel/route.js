import { cookies } from "next/headers";
import { getAuthFromCookieStore } from "@/lib/auth";
import { query, queryOne } from "@/lib/db";

// Lets a user cancel their own booking before they've checked in — e.g. if the
// gym turns out to be busy. Frees up the listing's occupancy for that day.
export async function POST(request, { params }) {
  const cookieStore = await cookies();
  const auth = await getAuthFromCookieStore(cookieStore, "user");
  if (!auth) return Response.json({ error: "Not authenticated" }, { status: 401 });

  const { id } = await params;
  const booking = await queryOne("SELECT * FROM bookings WHERE id = ?", [id]);
  if (!booking || booking.user_id !== auth.id) {
    return Response.json({ error: "Booking not found" }, { status: 404 });
  }
  if (booking.status !== "confirmed" || booking.checked_in_at) {
    return Response.json({ error: "This booking can no longer be cancelled" }, { status: 409 });
  }

  await query("UPDATE bookings SET status = 'cancelled' WHERE id = ?", [id]);
  const updated = await queryOne("SELECT * FROM bookings WHERE id = ?", [id]);
  return Response.json({ booking: updated });
}
