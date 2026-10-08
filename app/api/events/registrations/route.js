import { cookies } from "next/headers";
import { getAuthFromCookieStore } from "@/lib/auth";
import { query } from "@/lib/db";

export async function GET() {
  const cookieStore = await cookies();
  const auth = await getAuthFromCookieStore(cookieStore, "user");
  if (!auth) return Response.json({ error: "Not authenticated" }, { status: 401 });

  const registrations = await query(
    `SELECT r.id, r.registration_code, r.persons, r.amount, r.status, r.checked_in_at, r.created_at,
            e.id AS event_id, e.name AS event_name, e.image, e.location, e.event_time,
            e.bank_account_name, e.bank_account_number, e.bank_ifsc, e.upi_id, e.qr_image,
            COALESCE(p.business_name, u.name, u.email) AS organizer_name
     FROM event_registrations r
     JOIN events e ON e.id = r.event_id
     LEFT JOIN partners p ON p.id = e.partner_id AND e.creator_type = 'partner'
     LEFT JOIN users u ON u.id = e.creator_user_id AND e.creator_type = 'user'
     WHERE r.user_id = ?
     ORDER BY e.event_time DESC`,
    [auth.id]
  );

  return Response.json({ registrations });
}
