import { cookies } from "next/headers";
import { getAuthFromCookieStore } from "@/lib/auth";
import { query, queryOne } from "@/lib/db";
import { getListingOccupancy } from "@/lib/occupancy";

function generateBookingCode() {
  const digits = String(Math.floor(10000 + Math.random() * 90000));
  return `STR-${digits}`;
}

async function requirePartner() {
  const cookieStore = await cookies();
  return getAuthFromCookieStore(cookieStore, "partner");
}

async function fullBooking(id) {
  return queryOne(
    `SELECT b.*, u.name AS user_name, u.email AS user_email, pl.name AS listing_name
     FROM bookings b JOIN users u ON u.id = b.user_id JOIN partner_listings pl ON pl.id = b.listing_id
     WHERE b.id = ?`,
    [id]
  );
}

// Handles both check-in paths from the partner scanner:
//  - STR-xxxxx: an existing app booking — completes it (same as before).
//  - MEM-xxxxx: a walk-in scanning their membership QR directly. If they already
//    have a booking here today, it's completed the same way. If not, this is a
//    two-step flow: first call (confirm=false) returns a preview for the partner
//    to confirm in a popup; second call (confirm=true) creates AND completes the
//    booking in one step, still subject to the gym's daily capacity.
export async function POST(request) {
  const auth = await requirePartner();
  if (!auth) return Response.json({ error: "Not authenticated" }, { status: 401 });

  const body = await request.json().catch(() => ({}));
  const code = body.code?.toString().trim().toUpperCase();
  const listingId = body.listingId ? Number(body.listingId) : null;
  const confirm = body.confirm === true;

  if (!code) return Response.json({ error: "Code is required" }, { status: 400 });

  if (code.startsWith("STR-")) {
    const booking = await queryOne(
      `SELECT b.*, u.name AS user_name, u.email AS user_email, pl.name AS listing_name
       FROM bookings b JOIN users u ON u.id = b.user_id JOIN partner_listings pl ON pl.id = b.listing_id
       WHERE b.booking_code = ?`,
      [code]
    );
    if (!booking || booking.partner_id !== auth.id) {
      return Response.json({ error: "Booking not found for your centers" }, { status: 404 });
    }
    if (booking.status === "cancelled") {
      return Response.json({ error: "This booking was cancelled" }, { status: 409 });
    }
    if (booking.checked_in_at) {
      return Response.json({ error: "This booking has already been checked in", booking }, { status: 409 });
    }

    await query("UPDATE bookings SET checked_in_at = NOW(), status = 'completed' WHERE id = ?", [booking.id]);
    return Response.json({ type: "booking", booking: await fullBooking(booking.id) });
  }

  if (code.startsWith("MEM-")) {
    if (!Number.isFinite(listingId)) {
      return Response.json({ error: "Select which of your gyms this check-in is for" }, { status: 400 });
    }
    const listing = await queryOne(
      "SELECT id, partner_id FROM partner_listings WHERE id = ? AND status = 'APPROVED' AND is_active = 1",
      [listingId]
    );
    if (!listing || listing.partner_id !== auth.id) {
      return Response.json({ error: "Invalid gym selected" }, { status: 400 });
    }

    const membership = await queryOne(
      `SELECT um.*, u.name AS user_name, u.email AS user_email
       FROM user_memberships um JOIN users u ON u.id = um.user_id
       WHERE um.membership_code = ?`,
      [code]
    );
    if (!membership || membership.status !== "active" || membership.expires_at < new Date().toISOString().slice(0, 10)) {
      return Response.json({ error: "No active membership found for this code" }, { status: 403 });
    }

    // Already booked here today? Just complete that booking — no need to create a new one.
    const existingBooking = await queryOne(
      "SELECT * FROM bookings WHERE user_id = ? AND listing_id = ? AND booking_date = CURDATE() AND status != 'cancelled'",
      [membership.user_id, listingId]
    );
    if (existingBooking) {
      if (existingBooking.checked_in_at) {
        return Response.json({ error: "This member has already been checked in today", booking: await fullBooking(existingBooking.id) }, { status: 409 });
      }
      await query("UPDATE bookings SET checked_in_at = NOW(), status = 'completed' WHERE id = ?", [existingBooking.id]);
      return Response.json({ type: "membership", booking: await fullBooking(existingBooking.id) });
    }

    if (!confirm) {
      return Response.json({
        type: "membership",
        needsConfirmation: true,
        user: { name: membership.user_name, email: membership.user_email },
        membership: { planName: membership.plan_name, expiresAt: membership.expires_at },
      });
    }

    const occupancy = await getListingOccupancy(listingId);
    if (occupancy?.isFull) {
      return Response.json({ error: "This gym is full for today" }, { status: 409 });
    }

    let bookingCode = generateBookingCode();
    for (let i = 0; i < 5; i++) {
      const clash = await queryOne("SELECT id FROM bookings WHERE booking_code = ?", [bookingCode]);
      if (!clash) break;
      bookingCode = generateBookingCode();
    }

    const result = await query(
      `INSERT INTO bookings (booking_code, user_id, partner_id, listing_id, plan_name, session_label, booking_date, amount, membership_id, status, checked_in_at)
       VALUES (?, ?, ?, ?, ?, 'Walk-in', CURDATE(), 0, ?, 'completed', NOW())`,
      [bookingCode, membership.user_id, auth.id, listingId, membership.plan_name, membership.id]
    );

    return Response.json({ type: "membership", booking: await fullBooking(result.insertId) }, { status: 201 });
  }

  return Response.json({ error: "Invalid code format" }, { status: 400 });
}
