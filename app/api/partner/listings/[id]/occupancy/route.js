import { cookies } from "next/headers";
import { getAuthFromCookieStore } from "@/lib/auth";
import { queryOne, query } from "@/lib/db";
import { getListingOccupancy, setLocalOccupancy } from "@/lib/occupancy";

async function requireOwnListing(request, params) {
  const cookieStore = await cookies();
  const auth = await getAuthFromCookieStore(cookieStore, "partner");
  if (!auth) return { error: Response.json({ error: "Not authenticated" }, { status: 401 }) };

  const { id } = await params;
  const listing = await queryOne("SELECT id, partner_id, total_capacity FROM partner_listings WHERE id = ?", [id]);
  if (!listing || listing.partner_id !== auth.id) {
    return { error: Response.json({ error: "Listing not found" }, { status: 404 }) };
  }
  return { id, listing };
}

export async function GET(request, { params }) {
  const { error, id } = await requireOwnListing(request, params);
  if (error) return error;

  const occupancy = await getListingOccupancy(id);
  return Response.json(occupancy);
}

// Partner sets today's total capacity and/or their manual "local occupancy"
// (people at the gym who didn't come through the app).
export async function PUT(request, { params }) {
  const { error, id } = await requireOwnListing(request, params);
  if (error) return error;

  const body = await request.json().catch(() => ({}));

  if (body.totalCapacity !== undefined) {
    const cap = body.totalCapacity === null || body.totalCapacity === "" ? null : Number(body.totalCapacity);
    if (cap !== null && (!Number.isInteger(cap) || cap < 0)) {
      return Response.json({ error: "Total capacity must be a whole number" }, { status: 400 });
    }
    await query("UPDATE partner_listings SET total_capacity = ? WHERE id = ?", [cap, id]);
  }

  if (body.localOccupancy !== undefined) {
    const count = Number(body.localOccupancy);
    if (!Number.isInteger(count) || count < 0) {
      return Response.json({ error: "Local occupancy must be a whole number" }, { status: 400 });
    }
    await setLocalOccupancy(id, count);
  }

  const occupancy = await getListingOccupancy(id);
  return Response.json(occupancy);
}
