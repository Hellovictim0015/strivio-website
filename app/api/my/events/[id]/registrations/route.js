import { cookies } from "next/headers";
import { getEitherAuth } from "@/lib/auth";
import { query, queryOne } from "@/lib/db";

async function loadOwnEvent(id, auth) {
  const event = await queryOne("SELECT * FROM events WHERE id = ?", [id]);
  if (!event || event.creator_type !== auth.role) return null;
  const ownerId = auth.role === "partner" ? event.partner_id : event.creator_user_id;
  if (ownerId !== auth.id) return null;
  return event;
}

// The event organizer's view of who has registered, and whether they still
// owe payment (pending_payment) or have been manually marked as paid (confirmed).
export async function GET(request, { params }) {
  const cookieStore = await cookies();
  const auth = await getEitherAuth(cookieStore);
  if (!auth) return Response.json({ error: "Not authenticated" }, { status: 401 });

  const { id } = await params;
  const event = await loadOwnEvent(id, auth);
  if (!event) return Response.json({ error: "Event not found" }, { status: 404 });

  const registrations = await query(
    `SELECT r.id, r.registration_code, r.persons, r.amount, r.status, r.checked_in_at, r.created_at,
            u.name AS user_name, u.email AS user_email
     FROM event_registrations r JOIN users u ON u.id = r.user_id
     WHERE r.event_id = ? ORDER BY r.created_at DESC`,
    [id]
  );

  return Response.json({ event, registrations });
}
