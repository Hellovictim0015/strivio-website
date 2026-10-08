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

// The organizer manually confirms they've received payment (bank transfer / UPI
// scan happens outside the app) and marks this registrant as "in".
export async function POST(request, { params }) {
  const cookieStore = await cookies();
  const auth = await getEitherAuth(cookieStore);
  if (!auth) return Response.json({ error: "Not authenticated" }, { status: 401 });

  const { id, regId } = await params;
  const event = await loadOwnEvent(id, auth);
  if (!event) return Response.json({ error: "Event not found" }, { status: 404 });

  const registration = await queryOne(
    "SELECT * FROM event_registrations WHERE id = ? AND event_id = ?",
    [regId, id]
  );
  if (!registration) return Response.json({ error: "Registration not found" }, { status: 404 });
  if (registration.status !== "pending_payment") {
    return Response.json({ error: "This registration is not awaiting payment" }, { status: 409 });
  }

  await query("UPDATE event_registrations SET status = 'confirmed' WHERE id = ?", [regId]);
  const updated = await queryOne(
    `SELECT r.*, u.name AS user_name, u.email AS user_email FROM event_registrations r
     JOIN users u ON u.id = r.user_id WHERE r.id = ?`,
    [regId]
  );
  return Response.json({ registration: updated });
}
