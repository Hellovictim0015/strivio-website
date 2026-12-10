import { cookies } from "next/headers";
import { getAuthFromCookieStore } from "@/lib/auth";
import { query, queryOne } from "@/lib/db";

async function requireUser() {
  const cookieStore = await cookies();
  return getAuthFromCookieStore(cookieStore, "user");
}

// Open match-making lobbies (gym or non-gym games that still need players).
export async function GET(request) {
  const auth = await requireUser();
  if (!auth) return Response.json({ error: "Not authenticated" }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const venueType = searchParams.get("venueType");
  const conditions = ["l.status <> 'closed'", "l.play_time >= (NOW() - INTERVAL 2 HOUR)"];
  const params = [auth.id];
  if (venueType === "gym" || venueType === "non_gym") {
    conditions.push("l.venue_type = ?");
    params.push(venueType);
  }

  const lobbies = await query(
    `SELECT l.*, COALESCE(u.name, SUBSTRING_INDEX(u.email, '@', 1)) AS creator_name,
            pl.name AS listing_name,
            (SELECT COUNT(*) FROM lobby_players lp WHERE lp.lobby_id = l.id) AS joined_count,
            (SELECT COUNT(*) FROM lobby_players lp WHERE lp.lobby_id = l.id AND lp.user_id = ?) AS i_joined,
            (SELECT GROUP_CONCAT(COALESCE(u2.name, SUBSTRING_INDEX(u2.email, '@', 1)) SEPARATOR ', ')
               FROM lobby_players lp2 JOIN users u2 ON u2.id = lp2.user_id WHERE lp2.lobby_id = l.id) AS player_names
     FROM lobbies l
     JOIN users u ON u.id = l.creator_user_id
     LEFT JOIN partner_listings pl ON pl.id = l.listing_id
     WHERE ${conditions.join(" AND ")}
     ORDER BY l.play_time ASC LIMIT 100`,
    params
  );

  return Response.json({
    lobbies: lobbies.map((l) => ({
      ...l,
      is_mine: l.creator_user_id === auth.id,
      i_joined: l.i_joined > 0,
      joined_count: Number(l.joined_count),
    })),
  });
}

export async function POST(request) {
  const auth = await requireUser();
  if (!auth) return Response.json({ error: "Not authenticated" }, { status: 401 });

  const body = await request.json().catch(() => ({}));
  const title = body.title?.toString().trim();
  const sport = body.sport?.toString().trim();
  const venueType = body.venueType === "gym" ? "gym" : "non_gym";
  const playTime = body.playTime?.toString().trim();
  const playersNeeded = Number(body.playersNeeded);
  const description = body.description?.toString().trim() || null;
  let location = body.location?.toString().trim() || null;
  let latitude = body.latitude === "" || body.latitude == null ? null : Number(body.latitude);
  let longitude = body.longitude === "" || body.longitude == null ? null : Number(body.longitude);
  let listingId = null;

  if (!title) return Response.json({ error: "Please give your lobby a title" }, { status: 400 });
  if (!sport) return Response.json({ error: "Please choose a sport / activity" }, { status: 400 });
  if (!playTime || Number.isNaN(new Date(playTime).getTime())) {
    return Response.json({ error: "Please pick a valid date and time" }, { status: 400 });
  }
  if (!Number.isInteger(playersNeeded) || playersNeeded < 2 || playersNeeded > 50) {
    return Response.json({ error: "A lobby needs between 2 and 50 players" }, { status: 400 });
  }
  if ((latitude != null && !Number.isFinite(latitude)) || (longitude != null && !Number.isFinite(longitude))) {
    return Response.json({ error: "Invalid location" }, { status: 400 });
  }

  if (venueType === "gym") {
    const gym = await queryOne(
      "SELECT id, name, address, city, latitude, longitude FROM partner_listings WHERE id = ? AND status = 'APPROVED' AND is_active = 1",
      [Number(body.listingId)]
    );
    if (!gym) return Response.json({ error: "Please choose a gym from the list" }, { status: 400 });
    listingId = gym.id;
    location = [gym.name, gym.address || gym.city].filter(Boolean).join(", ");
    latitude = gym.latitude != null ? Number(gym.latitude) : null;
    longitude = gym.longitude != null ? Number(gym.longitude) : null;
  } else if (!location) {
    return Response.json({ error: "Please enter where you'll play" }, { status: 400 });
  }

  const result = await query(
    `INSERT INTO lobbies (creator_user_id, title, sport, venue_type, listing_id, location, latitude, longitude, play_time, players_needed, description, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'open')`,
    [auth.id, title, sport, venueType, listingId, location, latitude, longitude, playTime.replace("T", " ").slice(0, 19), playersNeeded, description]
  );
  // The organiser takes the first spot.
  await query("INSERT INTO lobby_players (lobby_id, user_id) VALUES (?, ?)", [result.insertId, auth.id]);

  const lobby = await queryOne("SELECT * FROM lobbies WHERE id = ?", [result.insertId]);
  return Response.json({ lobby }, { status: 201 });
}
