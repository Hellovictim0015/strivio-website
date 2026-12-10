import { cookies } from "next/headers";
import { getEitherAuth } from "@/lib/auth";
import { query, queryOne } from "@/lib/db";
import { saveUploadedImage } from "@/lib/upload";
import { parseEventFields, generateAccessCode } from "@/lib/events";
import { getPaymentProfile } from "@/lib/paymentProfile";

// "My events" — usable by a logged-in partner OR a logged-in user, since both
// can create events. Ownership is tracked via creator_type + partner_id/creator_user_id.
async function requireCreator() {
  const cookieStore = await cookies();
  return getEitherAuth(cookieStore);
}

export async function GET() {
  const auth = await requireCreator();
  if (!auth) return Response.json({ error: "Not authenticated" }, { status: 401 });

  const column = auth.role === "partner" ? "partner_id" : "creator_user_id";
  const events = await query(
    `SELECT * FROM events WHERE creator_type = ? AND ${column} = ? ORDER BY event_time DESC`,
    [auth.role, auth.id]
  );
  return Response.json({ events });
}

export async function POST(request) {
  const auth = await requireCreator();
  if (!auth) return Response.json({ error: "Not authenticated" }, { status: 401 });

  const formData = await request.formData();
  const { data, error } = parseEventFields(formData);
  if (error) return Response.json({ error }, { status: 400 });

  // The event image is optional — events without one show a default banner.
  const imageFile = formData.get("image");
  let imagePath = null;
  if (imageFile && typeof imageFile === "object" && imageFile.size > 0) {
    try {
      imagePath = await saveUploadedImage(imageFile, "events");
    } catch (err) {
      return Response.json({ error: err.message }, { status: 400 });
    }
  }

  // For a paid event, fall back to the creator's saved payment profile for any
  // field left blank in the form (so they don't have to retype it every time).
  let bankAccountName = data.bankAccountName;
  let bankAccountNumber = data.bankAccountNumber;
  let bankIfsc = data.bankIfsc;
  let upiId = data.upiId;
  let qrImage = null;

  const qrFile = formData.get("qrImage");
  if (qrFile && typeof qrFile === "object" && qrFile.size > 0) {
    try {
      qrImage = await saveUploadedImage(qrFile, "payments");
    } catch (err) {
      return Response.json({ error: err.message }, { status: 400 });
    }
  }

  if (data.price > 0 && (!bankAccountNumber && !upiId)) {
    const profile = await getPaymentProfile(auth.role, auth.id);
    if (profile) {
      bankAccountName = bankAccountName || profile.bank_account_name;
      bankAccountNumber = bankAccountNumber || profile.bank_account_number;
      bankIfsc = bankIfsc || profile.bank_ifsc;
      upiId = upiId || profile.upi_id;
      qrImage = qrImage || profile.qr_image;
    }
  }
  if (data.price > 0 && !bankAccountNumber && !upiId) {
    return Response.json(
      { error: "For a paid event, provide bank/UPI details here or save them once in your Payment Details settings" },
      { status: 400 }
    );
  }

  const accessCode = data.visibility === "locked" ? generateAccessCode() : null;
  const partnerId = auth.role === "partner" ? auth.id : null;
  const creatorUserId = auth.role === "user" ? auth.id : null;

  const result = await query(
    `INSERT INTO events
      (creator_type, partner_id, creator_user_id, name, description, image, price, capacity_type, total_slots,
       location, latitude, longitude, contact_phone, event_time, visibility, access_code,
       bank_account_name, bank_account_number, bank_ifsc, upi_id, qr_image, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING')`,
    [
      auth.role,
      partnerId,
      creatorUserId,
      data.name,
      data.description,
      imagePath,
      data.price,
      data.capacityType,
      data.totalSlots,
      data.location,
      data.latitude,
      data.longitude,
      data.contactPhone,
      data.eventTime,
      data.visibility,
      accessCode,
      bankAccountName,
      bankAccountNumber,
      bankIfsc,
      upiId,
      qrImage,
    ]
  );

  const event = await queryOne("SELECT * FROM events WHERE id = ?", [result.insertId]);
  return Response.json({ event }, { status: 201 });
}
