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

async function loadOwnListing(id, partnerId) {
  const listing = await queryOne("SELECT * FROM partner_listings WHERE id = ?", [id]);
  if (!listing || listing.partner_id !== partnerId) return null;
  listing.images = Array.isArray(listing.images) ? listing.images : JSON.parse(listing.images || "[]");
  return listing;
}

export async function GET(request, { params }) {
  const auth = await requirePartner();
  if (!auth) return Response.json({ error: "Not authenticated" }, { status: 401 });

  const { id } = await params;
  const listing = await loadOwnListing(id, auth.id);
  if (!listing) return Response.json({ error: "Listing not found" }, { status: 404 });

  return Response.json({ listing });
}

// Editing content resets the listing to PENDING so admin can re-review the change.
export async function PUT(request, { params }) {
  const auth = await requirePartner();
  if (!auth) return Response.json({ error: "Not authenticated" }, { status: 401 });

  const { id } = await params;
  const listing = await loadOwnListing(id, auth.id);
  if (!listing) return Response.json({ error: "Listing not found" }, { status: 404 });

  const formData = await request.formData();
  const name = formData.get("name")?.toString().trim() || listing.name;
  const description = formData.get("description")?.toString().trim() ?? listing.description;
  const categoryId = formData.get("categoryId")?.toString() || listing.category_id;
  const address = formData.get("address")?.toString().trim() ?? listing.address;
  const city = formData.get("city")?.toString().trim() ?? listing.city;
  const phone = formData.get("phone")?.toString().trim() ?? listing.phone;
  const openingInput = formData.get("openingTime")?.toString().trim();
  const openingTime = openingInput ? normalizeTime(openingInput) : listing.opening_time;
  const closingInput = formData.get("closingTime")?.toString().trim();
  const closingTime = closingInput ? normalizeTime(closingInput) : listing.closing_time;
  const services = formData.get("services")?.toString().trim() ?? listing.services;
  const newImageFiles = formData.getAll("images").filter((f) => typeof f === "object" && f.size > 0);
  const keepExisting = formData.get("keepExistingImages") !== "false";

  let totalCapacity = listing.total_capacity;
  const totalCapacityRaw = formData.get("totalCapacity");
  if (totalCapacityRaw !== null) {
    totalCapacity = totalCapacityRaw === "" ? null : Number(totalCapacityRaw);
    if (totalCapacity !== null && (!Number.isInteger(totalCapacity) || totalCapacity < 0)) {
      return Response.json({ error: "Total capacity must be a whole number" }, { status: 400 });
    }
  }

  if ((openingInput && !openingTime) || (closingInput && !closingTime)) {
    return Response.json({ error: "Please select valid opening and closing times" }, { status: 400 });
  }

  const { latitude, longitude, error: latLngError } = parseLatLng(formData);
  if (latLngError) {
    return Response.json({ error: latLngError }, { status: 400 });
  }

  const tooClose = await findPartnerTooClose(latitude, longitude, auth.id);
  if (tooClose) {
    return Response.json({ error: tooCloseMessage(tooClose) }, { status: 409 });
  }

  const category = await queryOne("SELECT id FROM categories WHERE id = ?", [categoryId]);
  if (!category) return Response.json({ error: "Invalid category" }, { status: 400 });

  let images = keepExisting ? listing.images : [];
  if (newImageFiles.length > 0) {
    try {
      const uploaded = await saveUploadedImages(newImageFiles, "listings");
      images = [...images, ...uploaded];
    } catch (err) {
      return Response.json({ error: err.message }, { status: 400 });
    }
  }
  if (images.length === 0) {
    return Response.json({ error: "At least one listing image is required" }, { status: 400 });
  }

  await query(
    `UPDATE partner_listings SET
      name = ?, description = ?, category_id = ?, address = ?, city = ?,
      phone = ?, opening_time = ?, closing_time = ?, latitude = ?, longitude = ?, total_capacity = ?, services = ?, images = ?, status = 'PENDING', rejection_reason = NULL
     WHERE id = ?`,
    [name, description, categoryId, address, city, phone, openingTime, closingTime, latitude, longitude, totalCapacity, services, JSON.stringify(images), id]
  );

  const updated = await loadOwnListing(id, auth.id);
  return Response.json({ listing: updated });
}

// Deactivates (soft-delete) rather than hard-deleting, since bookings reference this listing.
export async function DELETE(request, { params }) {
  const auth = await requirePartner();
  if (!auth) return Response.json({ error: "Not authenticated" }, { status: 401 });

  const { id } = await params;
  const listing = await loadOwnListing(id, auth.id);
  if (!listing) return Response.json({ error: "Listing not found" }, { status: 404 });

  await query("UPDATE partner_listings SET is_active = 0 WHERE id = ?", [id]);
  return Response.json({ message: "Listing deactivated" });
}

// Reactivate a previously deactivated listing.
export async function PATCH(request, { params }) {
  const auth = await requirePartner();
  if (!auth) return Response.json({ error: "Not authenticated" }, { status: 401 });

  const { id } = await params;
  const listing = await loadOwnListing(id, auth.id);
  if (!listing) return Response.json({ error: "Listing not found" }, { status: 404 });

  const body = await request.json().catch(() => ({}));
  const isActive = body.isActive !== false;
  await query("UPDATE partner_listings SET is_active = ? WHERE id = ?", [isActive ? 1 : 0, id]);

  const updated = await loadOwnListing(id, auth.id);
  return Response.json({ listing: updated });
}
