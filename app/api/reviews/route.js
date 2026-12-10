import { cookies } from "next/headers";
import { getAuthFromCookieStore } from "@/lib/auth";
import { query, queryOne } from "@/lib/db";

function summarize(rows) {
  if (rows.length === 0) return { avg: null, count: 0 };
  const sum = rows.reduce((t, r) => t + r.rating, 0);
  return { avg: Math.round((sum / rows.length) * 10) / 10, count: rows.length };
}

// Public: ratings & reviews for one gym listing — separately for "the gym" and
// "the gym owner". If a user is logged in, also says whether they may review.
export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const listingId = Number(searchParams.get("listingId"));
  if (!Number.isFinite(listingId)) return Response.json({ error: "listingId is required" }, { status: 400 });

  const cookieStore = await cookies();
  const auth = await getAuthFromCookieStore(cookieStore, "user");

  const rows = await query(
    `SELECT r.id, r.user_id, r.target, r.rating, r.comment, r.created_at,
            COALESCE(u.name, SUBSTRING_INDEX(u.email, '@', 1)) AS user_name
     FROM reviews r JOIN users u ON u.id = r.user_id
     WHERE r.listing_id = ? ORDER BY r.created_at DESC LIMIT 200`,
    [listingId]
  );

  const gym = rows.filter((r) => r.target === "gym");
  const owner = rows.filter((r) => r.target === "owner");
  const strip = ({ user_id, ...rest }) => rest;

  let canReview = false;
  let mine = { gym: null, owner: null };
  if (auth) {
    const booked = await queryOne(
      "SELECT id FROM bookings WHERE user_id = ? AND listing_id = ? AND status <> 'cancelled' LIMIT 1",
      [auth.id, listingId]
    );
    canReview = !!booked;
    mine = {
      gym: gym.find((r) => r.user_id === auth.id) ? strip(gym.find((r) => r.user_id === auth.id)) : null,
      owner: owner.find((r) => r.user_id === auth.id) ? strip(owner.find((r) => r.user_id === auth.id)) : null,
    };
  }

  return Response.json({
    gym: { ...summarize(gym), reviews: gym.slice(0, 20).map(strip) },
    owner: { ...summarize(owner), reviews: owner.slice(0, 20).map(strip) },
    loggedIn: !!auth,
    canReview,
    mine,
  });
}

// A user who has booked at this gym rates the gym and/or its owner (1-5 stars).
export async function POST(request) {
  const cookieStore = await cookies();
  const auth = await getAuthFromCookieStore(cookieStore, "user");
  if (!auth) return Response.json({ error: "Please log in to leave a review" }, { status: 401 });

  const body = await request.json().catch(() => ({}));
  const listingId = Number(body.listingId);
  const target = body.target;
  const rating = Number(body.rating);
  const comment = body.comment?.toString().trim().slice(0, 1000) || null;

  if (!Number.isFinite(listingId)) return Response.json({ error: "listingId is required" }, { status: 400 });
  if (!["gym", "owner"].includes(target)) return Response.json({ error: "Choose gym or owner" }, { status: 400 });
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return Response.json({ error: "Rating must be 1 to 5 stars" }, { status: 400 });
  }

  const listing = await queryOne("SELECT id, partner_id FROM partner_listings WHERE id = ?", [listingId]);
  if (!listing) return Response.json({ error: "Gym not found" }, { status: 404 });

  const booked = await queryOne(
    "SELECT id FROM bookings WHERE user_id = ? AND listing_id = ? AND status <> 'cancelled' LIMIT 1",
    [auth.id, listingId]
  );
  if (!booked) return Response.json({ error: "Book this gym first to leave a review" }, { status: 403 });

  await query(
    `INSERT INTO reviews (user_id, listing_id, partner_id, target, rating, comment)
     VALUES (?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE rating = VALUES(rating), comment = VALUES(comment)`,
    [auth.id, listingId, listing.partner_id, target, rating, comment]
  );
  return Response.json({ ok: true }, { status: 201 });
}
