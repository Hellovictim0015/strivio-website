import { query } from "@/lib/db";
import { requireAdmin, unauthorized } from "@/lib/adminAuth";

// Everything waiting on an admin decision, in one response: pending gym listings
// and pending events (partner- or user-created).
export async function GET() {
  if (!(await requireAdmin())) return unauthorized();

  const listings = await query(
    `SELECT pl.id, pl.name, pl.city, pl.address, pl.total_capacity, pl.images, pl.created_at,
            c.name AS category_name, p.business_name AS partner_name, p.email AS partner_email
     FROM partner_listings pl
     JOIN categories c ON c.id = pl.category_id
     JOIN partners p ON p.id = pl.partner_id
     WHERE pl.status = 'PENDING'
     ORDER BY pl.created_at ASC`
  );
  const events = await query(
    `SELECT e.id, e.name, e.location, e.event_time, e.price, e.image, e.creator_type, e.created_at,
            COALESCE(p.business_name, u.name, u.email) AS organizer_name
     FROM events e
     LEFT JOIN partners p ON p.id = e.partner_id AND e.creator_type = 'partner'
     LEFT JOIN users u ON u.id = e.creator_user_id AND e.creator_type = 'user'
     WHERE e.status = 'PENDING'
     ORDER BY e.created_at ASC`
  );

  return Response.json({
    listings: listings.map((l) => ({ ...l, images: Array.isArray(l.images) ? l.images : JSON.parse(l.images || "[]") })),
    events,
  });
}
