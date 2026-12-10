import { cookies } from "next/headers";
import { getAuthFromCookieStore } from "@/lib/auth";
import { query, queryOne } from "@/lib/db";
import { normalizeTime } from "@/lib/time";
import { findPartnerTooClose, tooCloseMessage } from "@/lib/proximity";

const PARTNER_COLUMNS =
  "id, email, name, business_name, phone, staff_phone, address, city, pincode, latitude, longitude, opening_time, closing_time, description, status, is_hidden, created_at";

export async function GET() {
  const cookieStore = await cookies();
  const auth = await getAuthFromCookieStore(cookieStore, "partner");
  if (!auth) {
    return Response.json({ error: "Not authenticated" }, { status: 401 });
  }

  const partner = await queryOne(`SELECT ${PARTNER_COLUMNS} FROM partners WHERE id = ?`, [auth.id]);
  if (!partner || partner.status === "disabled") {
    return Response.json({ error: "Not authenticated" }, { status: 401 });
  }

  return Response.json({ partner });
}

// Lets a partner edit their own business profile, including the extended
// location/contact fields and the "hide my business publicly" toggle.
export async function PATCH(request) {
  const cookieStore = await cookies();
  const auth = await getAuthFromCookieStore(cookieStore, "partner");
  if (!auth) {
    return Response.json({ error: "Not authenticated" }, { status: 401 });
  }

  const partner = await queryOne("SELECT * FROM partners WHERE id = ?", [auth.id]);
  if (!partner || partner.status === "disabled") {
    return Response.json({ error: "Not authenticated" }, { status: 401 });
  }

  const body = await request.json().catch(() => ({}));
  const name = body.name?.toString().trim() || partner.name;
  const businessName = body.businessName?.toString().trim() || partner.business_name;
  const phone = body.phone?.toString().trim() || partner.phone;
  const staffPhone = body.staffPhone !== undefined ? body.staffPhone?.toString().trim() || null : partner.staff_phone;
  const address = body.address !== undefined ? body.address?.toString().trim() || null : partner.address;
  const city = body.city !== undefined ? body.city?.toString().trim() || null : partner.city;
  const pincode = body.pincode !== undefined ? body.pincode?.toString().trim() || null : partner.pincode;
  const description = body.description !== undefined ? body.description?.toString().trim() || null : partner.description;
  let openingTime = partner.opening_time;
  let closingTime = partner.closing_time;
  if (body.openingTime !== undefined && body.openingTime !== "") {
    openingTime = normalizeTime(body.openingTime);
    if (!openingTime) return Response.json({ error: "Please select a valid opening time" }, { status: 400 });
  }
  if (body.closingTime !== undefined && body.closingTime !== "") {
    closingTime = normalizeTime(body.closingTime);
    if (!closingTime) return Response.json({ error: "Please select a valid closing time" }, { status: 400 });
  }
  const isHidden = body.isHidden !== undefined ? (body.isHidden ? 1 : 0) : partner.is_hidden;

  let latitude = partner.latitude;
  if (body.latitude !== undefined) {
    latitude = body.latitude === null || body.latitude === "" ? null : Number(body.latitude);
    if (latitude !== null && (!Number.isFinite(latitude) || latitude < -90 || latitude > 90)) {
      return Response.json({ error: "Latitude must be between -90 and 90" }, { status: 400 });
    }
  }
  let longitude = partner.longitude;
  if (body.longitude !== undefined) {
    longitude = body.longitude === null || body.longitude === "" ? null : Number(body.longitude);
    if (longitude !== null && (!Number.isFinite(longitude) || longitude < -180 || longitude > 180)) {
      return Response.json({ error: "Longitude must be between -180 and 180" }, { status: 400 });
    }
  }

  if (!name || !businessName || !phone) {
    return Response.json({ error: "Name, business name and phone are required" }, { status: 400 });
  }
  if (latitude != null && longitude != null && (Number(latitude) !== Number(partner.latitude) || Number(longitude) !== Number(partner.longitude))) {
    const tooClose = await findPartnerTooClose(latitude, longitude, auth.id);
    if (tooClose) return Response.json({ error: tooCloseMessage(tooClose) }, { status: 409 });
  }
  if (!/^[\d+\-\s()]{7,20}$/.test(phone)) {
    return Response.json({ error: "Please enter a valid phone number" }, { status: 400 });
  }
  if (staffPhone && !/^[\d+\-\s()]{7,20}$/.test(staffPhone)) {
    return Response.json({ error: "Please enter a valid staff phone number" }, { status: 400 });
  }

  await query(
    `UPDATE partners SET
      name = ?, business_name = ?, phone = ?, staff_phone = ?, address = ?, city = ?, pincode = ?,
      latitude = ?, longitude = ?, opening_time = ?, closing_time = ?, description = ?, is_hidden = ?
     WHERE id = ?`,
    [name, businessName, phone, staffPhone, address, city, pincode, latitude, longitude, openingTime, closingTime, description, isHidden, auth.id]
  );

  const updated = await queryOne(`SELECT ${PARTNER_COLUMNS} FROM partners WHERE id = ?`, [auth.id]);
  return Response.json({ partner: updated });
}
