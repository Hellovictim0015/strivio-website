import { cookies } from "next/headers";
import { getAuthFromCookieStore } from "@/lib/auth";
import { query, queryOne } from "@/lib/db";

function generateRegistrationCode() {
  const digits = String(Math.floor(10000 + Math.random() * 90000));
  return `EVT-${digits}`;
}

export async function POST(request, { params }) {
  const cookieStore = await cookies();
  const auth = await getAuthFromCookieStore(cookieStore, "user");
  if (!auth) return Response.json({ error: "Not authenticated" }, { status: 401 });

  const { id } = await params;
  const body = await request.json().catch(() => ({}));
  const persons = Number.isInteger(Number(body.persons)) && Number(body.persons) > 0 ? Number(body.persons) : 1;
  const accessCode = body.accessCode?.toString().trim().toUpperCase() || null;

  const event = await queryOne(
    `SELECT e.* FROM events e
     LEFT JOIN partners p ON p.id = e.partner_id AND e.creator_type = 'partner'
     LEFT JOIN users u ON u.id = e.creator_user_id AND e.creator_type = 'user'
     WHERE e.id = ? AND e.status = 'APPROVED' AND e.is_active = 1
       AND ((e.creator_type = 'partner' AND p.status = 'active' AND p.is_hidden = 0)
            OR (e.creator_type = 'user' AND u.status = 'active'))`,
    [id]
  );
  if (!event) return Response.json({ error: "This event is not available" }, { status: 404 });

  if (event.visibility === "locked") {
    if (!accessCode || accessCode !== event.access_code) {
      return Response.json({ error: "Incorrect event code" }, { status: 403 });
    }
  }

  if (persons > 50) {
    return Response.json({ error: "Please register 50 or fewer persons at a time" }, { status: 400 });
  }

  const existing = await queryOne(
    "SELECT id FROM event_registrations WHERE event_id = ? AND user_id = ? AND status != 'cancelled'",
    [id, auth.id]
  );
  if (existing) return Response.json({ error: "You're already registered for this event" }, { status: 409 });

  // Atomically claim `persons` slots: only increments if there's room (or capacity is unlimited).
  const claim = await query(
    `UPDATE events SET booked_slots = booked_slots + ?
     WHERE id = ? AND (capacity_type = 'unlimited' OR booked_slots + ? <= total_slots)`,
    [persons, id, persons]
  );
  if (claim.affectedRows === 0) {
    return Response.json({ error: "Not enough spots left for this event" }, { status: 409 });
  }

  const amount = Number(event.price) * persons;
  const status = Number(event.price) > 0 ? "pending_payment" : "confirmed";

  let registrationCode = generateRegistrationCode();
  try {
    for (let i = 0; i < 5; i++) {
      const clash = await queryOne("SELECT id FROM event_registrations WHERE registration_code = ?", [registrationCode]);
      if (!clash) break;
      registrationCode = generateRegistrationCode();
    }

    const result = await query(
      "INSERT INTO event_registrations (registration_code, event_id, user_id, persons, amount, status) VALUES (?, ?, ?, ?, ?, ?)",
      [registrationCode, id, auth.id, persons, amount, status]
    );

    const registration = await queryOne(
      `SELECT r.*, e.name AS event_name, e.event_time, e.location,
              e.bank_account_name, e.bank_account_number, e.bank_ifsc, e.upi_id, e.qr_image
       FROM event_registrations r
       JOIN events e ON e.id = r.event_id WHERE r.id = ?`,
      [result.insertId]
    );
    return Response.json({ registration }, { status: 201 });
  } catch (err) {
    // Roll back the slot claim if the registration insert failed (e.g. a concurrent duplicate).
    await query("UPDATE events SET booked_slots = booked_slots - ? WHERE id = ?", [persons, id]);
    if (err.code === "ER_DUP_ENTRY") {
      return Response.json({ error: "You're already registered for this event" }, { status: 409 });
    }
    throw err;
  }
}
