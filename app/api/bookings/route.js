import { cookies } from "next/headers";
import { getAuthFromCookieStore } from "@/lib/auth";
import { query, queryOne } from "@/lib/db";
import { getActiveMembership } from "@/lib/membership";
import { getListingOccupancy } from "@/lib/occupancy";

function generateBookingCode() {
  const digits = String(Math.floor(10000 + Math.random() * 90000));
  return `STR-${digits}`;
}

export async function GET() {
  const cookieStore = await cookies();
  const auth = await getAuthFromCookieStore(cookieStore, "user");
  if (!auth) return Response.json({ error: "Not authenticated" }, { status: 401 });

  const bookings = await query(
    `SELECT b.id, b.booking_code, b.plan_name, b.persons, b.session_label, b.booking_date, b.status, b.amount, b.created_at,
            pl.id AS listing_id, pl.name AS listing_name, pl.city, pl.images,
            c.name AS category_name
     FROM bookings b
     JOIN partner_listings pl ON pl.id = b.listing_id
     JOIN categories c ON c.id = pl.category_id
     WHERE b.user_id = ?
     ORDER BY b.booking_date DESC, b.created_at DESC`,
    [auth.id]
  );

  const parsed = bookings.map((b) => ({ ...b, images: Array.isArray(b.images) ? b.images : JSON.parse(b.images || "[]") }));
  return Response.json({ bookings: parsed });
}

// Booking a gym no longer takes a per-listing price plan — it's gated entirely
// on holding an active (unexpired) platform membership, which works at ANY
// approved gym. The listing's daily capacity (app bookings + partner's manual
// walk-in count) is still enforced.
export async function POST(request) {
  const cookieStore = await cookies();
  const auth = await getAuthFromCookieStore(cookieStore, "user");
  if (!auth) return Response.json({ error: "Not authenticated" }, { status: 401 });

  const body = await request.json().catch(() => ({}));
  const listingId = Number(body.listingId);
  const sessionLabel = body.sessionLabel?.toString().trim() || null;
  const bookingDate = body.bookingDate?.toString().trim();

  if (!Number.isFinite(listingId) || !bookingDate || !/^\d{4}-\d{2}-\d{2}$/.test(bookingDate)) {
    return Response.json({ error: "listingId and a valid bookingDate (YYYY-MM-DD) are required" }, { status: 400 });
  }

  const membership = await getActiveMembership(auth.id);
  if (!membership) {
    return Response.json(
      { error: "You need an active membership to book. Visit the Pricing page to get one.", requiresMembership: true },
      { status: 403 }
    );
  }

  const listing = await queryOne(
    `SELECT pl.id, pl.partner_id FROM partner_listings pl
     JOIN partners p ON p.id = pl.partner_id
     WHERE pl.id = ? AND pl.status = 'APPROVED' AND pl.is_active = 1 AND p.status = 'active' AND p.is_hidden = 0`,
    [listingId]
  );
  if (!listing) {
    return Response.json({ error: "This listing is not available for booking" }, { status: 404 });
  }

  const existing = await queryOne(
    "SELECT id FROM bookings WHERE user_id = ? AND listing_id = ? AND booking_date = ? AND status != 'cancelled'",
    [auth.id, listingId, bookingDate]
  );
  if (existing) {
    return Response.json({ error: "You already have a booking at this gym for that date" }, { status: 409 });
  }

  // Only enforce capacity for same-day bookings — occupancy tracks "today".
  if (bookingDate === new Date().toISOString().slice(0, 10)) {
    const occupancy = await getListingOccupancy(listingId);
    if (occupancy?.isFull) {
      return Response.json({ error: "This gym is full for today. Please try another time or center." }, { status: 409 });
    }
  }

  let bookingCode = generateBookingCode();
  for (let i = 0; i < 5; i++) {
    const clash = await queryOne("SELECT id FROM bookings WHERE booking_code = ?", [bookingCode]);
    if (!clash) break;
    bookingCode = generateBookingCode();
  }

  const result = await query(
    `INSERT INTO bookings (booking_code, user_id, partner_id, listing_id, plan_name, persons, session_label, booking_date, amount, membership_id, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, 'confirmed')`,
    [bookingCode, auth.id, listing.partner_id, listingId, membership.plan_name, null, sessionLabel, bookingDate, membership.id]
  );

  const booking = await queryOne(
    `SELECT b.*, pl.name AS listing_name, pl.city, pl.images, c.name AS category_name
     FROM bookings b
     JOIN partner_listings pl ON pl.id = b.listing_id
     JOIN categories c ON c.id = pl.category_id
     WHERE b.id = ?`,
    [result.insertId]
  );
  booking.images = Array.isArray(booking.images) ? booking.images : JSON.parse(booking.images || "[]");

  return Response.json({ booking }, { status: 201 });
}
