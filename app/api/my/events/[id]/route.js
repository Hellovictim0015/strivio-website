import { cookies } from "next/headers";
import { getEitherAuth } from "@/lib/auth";
import { query, queryOne } from "@/lib/db";
import { saveUploadedImage } from "@/lib/upload";
import { parseEventFields, generateAccessCode } from "@/lib/events";

async function requireCreator() {
  const cookieStore = await cookies();
  return getEitherAuth(cookieStore);
}

async function loadOwnEvent(id, auth) {
  const event = await queryOne("SELECT * FROM events WHERE id = ?", [id]);
  if (!event || event.creator_type !== auth.role) return null;
  const ownerId = auth.role === "partner" ? event.partner_id : event.creator_user_id;
  if (ownerId !== auth.id) return null;
  return event;
}

export async function GET(request, { params }) {
  const auth = await requireCreator();
  if (!auth) return Response.json({ error: "Not authenticated" }, { status: 401 });

  const { id } = await params;
  const event = await loadOwnEvent(id, auth);
  if (!event) return Response.json({ error: "Event not found" }, { status: 404 });

  return Response.json({ event });
}

// Editing resets the event to PENDING so admin can re-review the change.
export async function PUT(request, { params }) {
  const auth = await requireCreator();
  if (!auth) return Response.json({ error: "Not authenticated" }, { status: 401 });

  const { id } = await params;
  const event = await loadOwnEvent(id, auth);
  if (!event) return Response.json({ error: "Event not found" }, { status: 404 });

  const formData = await request.formData();
  const { data, error } = parseEventFields(formData);
  if (error) return Response.json({ error }, { status: 400 });

  if (data.capacityType === "limited" && data.totalSlots < event.booked_slots) {
    return Response.json(
      { error: `Total slots cannot be less than the ${event.booked_slots} already registered` },
      { status: 400 }
    );
  }

  let imagePath = event.image;
  const imageFile = formData.get("image");
  if (imageFile && typeof imageFile === "object" && imageFile.size > 0) {
    try {
      imagePath = await saveUploadedImage(imageFile, "events");
    } catch (err) {
      return Response.json({ error: err.message }, { status: 400 });
    }
  }

  let qrImage = event.qr_image;
  const qrFile = formData.get("qrImage");
  if (qrFile && typeof qrFile === "object" && qrFile.size > 0) {
    try {
      qrImage = await saveUploadedImage(qrFile, "payments");
    } catch (err) {
      return Response.json({ error: err.message }, { status: 400 });
    }
  }

  const bankAccountNumber = data.bankAccountNumber || event.bank_account_number;
  const upiId = data.upiId || event.upi_id;
  if (data.price > 0 && !bankAccountNumber && !upiId) {
    return Response.json({ error: "For a paid event, provide bank/UPI details so attendees can pay you" }, { status: 400 });
  }

  // Access code: keep the existing one if still locked, generate a new one if
  // switching to locked from public, clear it if switching to public.
  let accessCode = event.access_code;
  if (data.visibility === "locked" && !accessCode) accessCode = generateAccessCode();
  if (data.visibility === "public") accessCode = null;

  await query(
    `UPDATE events SET
      name = ?, description = ?, image = ?, price = ?, capacity_type = ?, total_slots = ?,
      location = ?, latitude = ?, longitude = ?, contact_phone = ?, event_time = ?,
      visibility = ?, access_code = ?,
      bank_account_name = ?, bank_account_number = ?, bank_ifsc = ?, upi_id = ?, qr_image = ?,
      status = 'PENDING', rejection_reason = NULL
     WHERE id = ?`,
    [
      data.name, data.description, imagePath, data.price, data.capacityType, data.totalSlots,
      data.location, data.latitude, data.longitude, data.contactPhone, data.eventTime,
      data.visibility, accessCode,
      data.bankAccountName || event.bank_account_name, bankAccountNumber, data.bankIfsc || event.bank_ifsc, upiId, qrImage,
      id,
    ]
  );

  const updated = await loadOwnEvent(id, auth);
  return Response.json({ event: updated });
}

// Deactivates (soft-delete) rather than hard-deleting, since registrations reference this event.
export async function DELETE(request, { params }) {
  const auth = await requireCreator();
  if (!auth) return Response.json({ error: "Not authenticated" }, { status: 401 });

  const { id } = await params;
  const event = await loadOwnEvent(id, auth);
  if (!event) return Response.json({ error: "Event not found" }, { status: 404 });

  await query("UPDATE events SET is_active = 0 WHERE id = ?", [id]);
  return Response.json({ message: "Event deactivated" });
}

export async function PATCH(request, { params }) {
  const auth = await requireCreator();
  if (!auth) return Response.json({ error: "Not authenticated" }, { status: 401 });

  const { id } = await params;
  const event = await loadOwnEvent(id, auth);
  if (!event) return Response.json({ error: "Event not found" }, { status: 404 });

  const body = await request.json().catch(() => ({}));
  const isActive = body.isActive !== false;
  await query("UPDATE events SET is_active = ? WHERE id = ?", [isActive ? 1 : 0, id]);

  const updated = await loadOwnEvent(id, auth);
  return Response.json({ event: updated });
}
