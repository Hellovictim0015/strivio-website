import { randomUUID } from "crypto";
import { cookies } from "next/headers";
import { getAuthFromCookieStore } from "@/lib/auth";
import { query, queryOne } from "@/lib/db";
import { saveUploadedImages } from "@/lib/upload";
import { parseLatLng } from "@/lib/geo";
import { normalizeTime } from "@/lib/time";
import { findPartnerTooClose, tooCloseMessage } from "@/lib/proximity";

async function requirePartner() {
  const cookieStore = await cookies();
  return getAuthFromCookieStore(cookieStore, "partner");
}

export async function GET() {
  const auth = await requirePartner();
  if (!auth) return Response.json({ error: "Not authenticated" }, { status: 401 });

  const listings = await query(
    `SELECT pl.*,
            (SELECT COUNT(*) FROM bookings b WHERE b.listing_id = pl.id) AS booking_count,
            (SELECT COUNT(*) FROM bookings b WHERE b.listing_id = pl.id AND b.booking_date = CURDATE() AND b.status IN ('confirmed','completed')) AS today_bookings,
            c.name AS category_name
     FROM partner_listings pl
     JOIN categories c ON c.id = pl.category_id
     WHERE pl.partner_id = ?
     ORDER BY pl.created_at DESC`,
    [auth.id]
  );

  const today = new Date().toISOString().slice(0, 10);
  const parsed = listings.map((l) => {
    const localToday = l.local_occupancy_date && l.local_occupancy_date.toString().slice(0, 10) === today ? l.local_occupancy : 0;
    return {
      ...l,
      images: Array.isArray(l.images) ? l.images : JSON.parse(l.images || "[]"),
      occupancy: {
        totalCapacity: l.total_capacity,
        localOccupancy: localToday,
        appBookings: l.today_bookings,
        occupied: localToday + l.today_bookings,
        isFull: l.total_capacity != null && localToday + l.today_bookings >= l.total_capacity,
      },
    };
  });
  return Response.json({ listings: parsed });
}

// Listings no longer carry their own price — booking any approved gym only
// requires an active platform membership (set up on the admin/pricing side).
export async function POST(request) {
  const auth = await requirePartner();
  if (!auth) return Response.json({ error: "Not authenticated" }, { status: 401 });

  const formData = await request.formData();
  const name = formData.get("name")?.toString().trim();
  const description = formData.get("description")?.toString().trim() || null;
  const categoryId = formData.get("categoryId")?.toString();
  const address = formData.get("address")?.toString().trim() || null;
  const city = formData.get("city")?.toString().trim() || null;
  const phone = formData.get("phone")?.toString().trim() || null;
  const openingRaw = formData.get("openingTime")?.toString().trim() || null;
  const openingTime = normalizeTime(openingRaw);
  const closingRaw = formData.get("closingTime")?.toString().trim() || null;
  const closingTime = normalizeTime(closingRaw);
  const services = formData.get("services")?.toString().trim() || null;
  const totalCapacityRaw = formData.get("totalCapacity");
  const imageFiles = formData.getAll("images").filter((f) => typeof f === "object" && f.size > 0);

  if (!name || !categoryId) {
    return Response.json({ error: "Name and category are required" }, { status: 400 });
  }
  if ((openingRaw && !openingTime) || (closingRaw && !closingTime)) {
    return Response.json({ error: "Please select valid opening and closing times" }, { status: 400 });
  }

  let totalCapacity = null;
  if (totalCapacityRaw !== null && totalCapacityRaw !== "") {
    totalCapacity = Number(totalCapacityRaw);
    if (!Number.isInteger(totalCapacity) || totalCapacity < 0) {
      return Response.json({ error: "Total capacity must be a whole number" }, { status: 400 });
    }
  }

  const { latitude, longitude, error: latLngError } = parseLatLng(formData);
  if (latLngError) {
    return Response.json({ error: latLngError }, { status: 400 });
  }

  const tooClose = await findPartnerTooClose(latitude, longitude, auth.id);
  if (tooClose) {
    return Response.json({ error: tooCloseMessage(tooClose) }, { status: 409 });
  }

  const category = await queryOne("SELECT id FROM categories WHERE id = ? AND status = 'active'", [categoryId]);
  if (!category) {
    return Response.json({ error: "Invalid category" }, { status: 400 });
  }

  if (imageFiles.length === 0) {
    return Response.json({ error: "At least one listing image is required" }, { status: 400 });
  }

  let imageUrls;
  try {
    imageUrls = await saveUploadedImages(imageFiles, "listings");
  } catch (err) {
    return Response.json({ error: err.message }, { status: 400 });
  }

  const qrToken = randomUUID();

  const result = await query(
    `INSERT INTO partner_listings
      (partner_id, category_id, name, description, address, city, phone, opening_time, closing_time, latitude, longitude, total_capacity, services, images, status, qr_token)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING', ?)`,
    [
      auth.id,
      categoryId,
      name,
      description,
      address,
      city,
      phone,
      openingTime,
      closingTime,
      latitude,
      longitude,
      totalCapacity,
      services,
      JSON.stringify(imageUrls),
      qrToken,
    ]
  );

  const listing = await queryOne("SELECT * FROM partner_listings WHERE id = ?", [result.insertId]);
  listing.images = Array.isArray(listing.images) ? listing.images : JSON.parse(listing.images || "[]");
  return Response.json({ listing }, { status: 201 });
}
