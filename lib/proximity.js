import { query } from "./db";

// Only one partner is allowed within this distance of another.
export const PARTNER_EXCLUSION_KM = 2;

const HAVERSINE = (alias) =>
  `(6371 * ACOS(LEAST(1, COS(RADIANS(?)) * COS(RADIANS(${alias}.latitude)) * COS(RADIANS(${alias}.longitude) - RADIANS(?)) + SIN(RADIANS(?)) * SIN(RADIANS(${alias}.latitude)))))`;

// Finds another partner (or one of another partner's pending/approved listings)
// within PARTNER_EXCLUSION_KM of the given point. Returns { distanceKm } or null.
export async function findPartnerTooClose(latitude, longitude, excludePartnerId = 0) {
  if (latitude == null || longitude == null) return null;

  const partnerRows = await query(
    `SELECT ${HAVERSINE("p")} AS distance_km
     FROM partners p
     WHERE p.latitude IS NOT NULL AND p.longitude IS NOT NULL AND p.status = 'active' AND p.id <> ?
     HAVING distance_km < ?
     ORDER BY distance_km ASC LIMIT 1`,
    [latitude, longitude, latitude, excludePartnerId, PARTNER_EXCLUSION_KM]
  );
  if (partnerRows[0]) return { distanceKm: Number(partnerRows[0].distance_km) };

  const listingRows = await query(
    `SELECT ${HAVERSINE("pl")} AS distance_km
     FROM partner_listings pl
     WHERE pl.latitude IS NOT NULL AND pl.longitude IS NOT NULL
       AND pl.is_active = 1 AND pl.status IN ('PENDING','APPROVED') AND pl.partner_id <> ?
     HAVING distance_km < ?
     ORDER BY distance_km ASC LIMIT 1`,
    [latitude, longitude, latitude, excludePartnerId, PARTNER_EXCLUSION_KM]
  );
  if (listingRows[0]) return { distanceKm: Number(listingRows[0].distance_km) };

  return null;
}

export function tooCloseMessage(hit) {
  return `Another partner is already registered within ${PARTNER_EXCLUSION_KM} km of this location (about ${hit.distanceKm.toFixed(1)} km away). Only one partner is allowed per ${PARTNER_EXCLUSION_KM} km area.`;
}
