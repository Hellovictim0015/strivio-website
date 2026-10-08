import { query } from "@/lib/db";

// Public: only APPROVED + active events from active creators (partner or user),
// soonest first. Locked events still appear here — joining them needs an access
// code, but browsing the list doesn't require one.
export async function GET() {
  const events = await query(
    `SELECT e.id, e.name, e.description, e.image, e.price, e.capacity_type, e.total_slots, e.booked_slots,
            e.location, e.latitude, e.longitude, e.contact_phone, e.event_time, e.visibility, e.creator_type,
            COALESCE(p.business_name, u.name, u.email) AS organizer_name
     FROM events e
     LEFT JOIN partners p ON p.id = e.partner_id AND e.creator_type = 'partner'
     LEFT JOIN users u ON u.id = e.creator_user_id AND e.creator_type = 'user'
     WHERE e.status = 'APPROVED' AND e.is_active = 1 AND e.event_time >= NOW()
       AND ((e.creator_type = 'partner' AND p.status = 'active' AND p.is_hidden = 0)
            OR (e.creator_type = 'user' AND u.status = 'active'))
     ORDER BY e.event_time ASC`
  );
  return Response.json({ events });
}
