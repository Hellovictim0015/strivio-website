import { query } from "@/lib/db";

// Public: only APPROVED + active listings are ever returned to normal users.
export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const categoryId = searchParams.get("category");
  const city = searchParams.get("city");
  const search = searchParams.get("q");

  const conditions = ["pl.status = 'APPROVED'", "pl.is_active = 1", "p.status = 'active'", "p.is_hidden = 0"];
  const params = [];

  if (categoryId) {
    conditions.push("pl.category_id = ?");
    params.push(categoryId);
  }
  if (city) {
    conditions.push("pl.city LIKE ?");
    params.push(`%${city}%`);
  }
  if (search) {
    conditions.push("(pl.name LIKE ? OR pl.description LIKE ?)");
    params.push(`%${search}%`, `%${search}%`);
  }

  const listings = await query(
    `SELECT pl.id, pl.name, pl.description, pl.price, pl.price_period, pl.address, pl.city, pl.phone,
            pl.opening_time, pl.closing_time, pl.latitude, pl.longitude, pl.images, pl.created_at,
            pl.total_capacity, pl.local_occupancy, pl.local_occupancy_date,
            (SELECT COUNT(*) FROM bookings b WHERE b.listing_id = pl.id AND b.booking_date = CURDATE() AND b.status IN ('confirmed','completed')) AS today_bookings,
            (SELECT ROUND(AVG(r.rating), 1) FROM reviews r WHERE r.listing_id = pl.id AND r.target = 'gym') AS avg_rating,
            (SELECT COUNT(*) FROM reviews r WHERE r.listing_id = pl.id AND r.target = 'gym') AS review_count,
            c.id AS category_id, c.name AS category_name,
            p.business_name AS partner_name
     FROM partner_listings pl
     JOIN categories c ON c.id = pl.category_id
     JOIN partners p ON p.id = pl.partner_id
     WHERE ${conditions.join(" AND ")}
     ORDER BY pl.created_at DESC`,
    params
  );

  const today = new Date().toISOString().slice(0, 10);
  const parsed = listings.map((l) => {
    const localToday = l.local_occupancy_date && l.local_occupancy_date.toString().slice(0, 10) === today ? l.local_occupancy : 0;
    const occupied = localToday + l.today_bookings;
    return {
      ...l,
      images: safeParseImages(l.images),
      occupancy: {
        totalCapacity: l.total_capacity,
        occupied,
        isFull: l.total_capacity != null && occupied >= l.total_capacity,
      },
    };
  });
  return Response.json({ listings: parsed });
}

function safeParseImages(images) {
  if (!images) return [];
  if (Array.isArray(images)) return images;
  try {
    return JSON.parse(images);
  } catch {
    return [];
  }
}
