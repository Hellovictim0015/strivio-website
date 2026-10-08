import { queryOne } from "@/lib/db";

// Public detail. access_code is never returned here — joining a locked event
// requires submitting the code to /register, which checks it server-side.
export async function GET(request, { params }) {
  const { id } = await params;
  if (!/^\d+$/.test(id)) return Response.json({ error: "Event not found" }, { status: 404 });

  const event = await queryOne(
    `SELECT e.id, e.name, e.description, e.image, e.price, e.capacity_type, e.total_slots, e.booked_slots,
            e.location, e.latitude, e.longitude, e.contact_phone, e.event_time, e.visibility, e.creator_type,
            e.bank_account_name, e.bank_account_number, e.bank_ifsc, e.upi_id, e.qr_image,
            COALESCE(p.business_name, u.name, u.email) AS organizer_name
     FROM events e
     LEFT JOIN partners p ON p.id = e.partner_id AND e.creator_type = 'partner'
     LEFT JOIN users u ON u.id = e.creator_user_id AND e.creator_type = 'user'
     WHERE e.id = ? AND e.status = 'APPROVED' AND e.is_active = 1
       AND ((e.creator_type = 'partner' AND p.status = 'active' AND p.is_hidden = 0)
            OR (e.creator_type = 'user' AND u.status = 'active'))`,
    [id]
  );

  if (!event) return Response.json({ error: "Event not found" }, { status: 404 });
  return Response.json({ event });
}
