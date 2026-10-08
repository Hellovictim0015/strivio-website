import { cookies } from "next/headers";
import { getAuthFromCookieStore } from "@/lib/auth";
import { query, queryOne } from "@/lib/db";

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
  const openingTime = body.openingTime !== undefined ? body.openingTime?.toString().trim() || null : partner.opening_time;
  const closingTime = body.closingTime !== undefined ? body.closingTime?.toString().trim() || null : partner.closing_time;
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
