import { query, queryOne } from "./db";

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

// A partner's "local occupancy" (walk-ins tracked outside the app) is a
// per-day counter that implicitly resets whenever the stored date isn't today.
function effectiveLocalOccupancy(listing) {
  const today = todayISO();
  const storedDate = listing.local_occupancy_date
    ? new Date(listing.local_occupancy_date).toISOString().slice(0, 10)
    : null;
  return storedDate === today ? listing.local_occupancy : 0;
}

// Today's occupancy = local (non-app) walk-ins tracked by the partner today,
// plus app bookings for today that aren't cancelled.
export async function getListingOccupancy(listingId) {
  const listing = await queryOne(
    "SELECT id, total_capacity, local_occupancy, local_occupancy_date FROM partner_listings WHERE id = ?",
    [listingId]
  );
  if (!listing) return null;

  const bookingRow = await queryOne(
    `SELECT COUNT(*) AS count FROM bookings
     WHERE listing_id = ? AND booking_date = CURDATE() AND status IN ('confirmed','completed')`,
    [listingId]
  );

  const local = effectiveLocalOccupancy(listing);
  const appBookings = bookingRow.count;
  const occupied = local + appBookings;

  return {
    totalCapacity: listing.total_capacity,
    localOccupancy: local,
    appBookings,
    occupied,
    isFull: listing.total_capacity != null && occupied >= listing.total_capacity,
  };
}

// Sets the partner's manual "local occupancy" count for today (auto-resets the
// stored date to today so tomorrow's read starts from 0 again).
export async function setLocalOccupancy(listingId, count) {
  await query(
    "UPDATE partner_listings SET local_occupancy = ?, local_occupancy_date = CURDATE() WHERE id = ?",
    [count, listingId]
  );
}
