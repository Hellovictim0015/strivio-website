import { cookies } from "next/headers";
import { getAuthFromCookieStore } from "@/lib/auth";
import { query } from "@/lib/db";

// GET /api/admin/events?status=PENDING|APPROVED|REJECTED (omit for all)
export async function GET(request) {
  const cookieStore = await cookies();
  const auth = await getAuthFromCookieStore(cookieStore, "admin");
  if (!auth) return Response.json({ error: "Not authenticated" }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const status = searchParams.get("status");

  const conditions = [];
  const params = [];
  if (status && ["PENDING", "APPROVED", "REJECTED"].includes(status)) {
    conditions.push("e.status = ?");
    params.push(status);
  }
  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

  const events = await query(
    `SELECT e.*,
            COALESCE(p.business_name, u.name, u.email) AS organizer_name,
            COALESCE(p.email, u.email) AS organizer_email,
            (SELECT COUNT(*) FROM event_registrations r WHERE r.event_id = e.id AND r.status = 'confirmed') AS confirmed_count,
            (SELECT COUNT(*) FROM event_registrations r WHERE r.event_id = e.id AND r.status = 'pending_payment') AS pending_payment_count,
            (SELECT COALESCE(SUM(r.amount), 0) FROM event_registrations r WHERE r.event_id = e.id AND r.status = 'confirmed') AS revenue_collected
     FROM events e
     LEFT JOIN partners p ON p.id = e.partner_id AND e.creator_type = 'partner'
     LEFT JOIN users u ON u.id = e.creator_user_id AND e.creator_type = 'user'
     ${where}
     ORDER BY e.created_at DESC`,
    params
  );

  return Response.json({ events });
}
