import { queryOne } from "./db";

export const MEMBERSHIP_PERIODS = ["day", "month", "quarter", "year"];

export function generateMembershipCode() {
  const digits = String(Math.floor(10000 + Math.random() * 90000));
  return `MEM-${digits}`;
}

// Adds a period's length to a starting date, returning a YYYY-MM-DD string.
export function computeExpiry(period, startDate = new Date()) {
  const d = new Date(startDate);
  if (period === "day") d.setDate(d.getDate() + 1);
  else if (period === "month") d.setMonth(d.getMonth() + 1);
  else if (period === "quarter") d.setMonth(d.getMonth() + 3);
  else if (period === "year") d.setFullYear(d.getFullYear() + 1);
  return d.toISOString().slice(0, 10);
}

// Returns the user's active (unexpired, non-cancelled) membership, or null.
// This is the single "does this user have a universal pass" check used both
// when creating a booking and when a partner scans a membership QR.
export async function getActiveMembership(userId) {
  return queryOne(
    `SELECT * FROM user_memberships
     WHERE user_id = ? AND status = 'active' AND expires_at >= CURDATE()
     ORDER BY expires_at DESC LIMIT 1`,
    [userId]
  );
}
