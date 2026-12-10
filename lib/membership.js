import { queryOne } from "./db";

export const MEMBERSHIP_PERIODS = ["day", "month", "quarter", "half_year", "year"];

export const PERIOD_LABELS = {
  day: "Per Day",
  month: "Per Month",
  quarter: "Per Quarter",
  half_year: "Per 6 Months",
  year: "Per Year",
};

// Number of days a plan of each period covers — used to show "₹33/day".
export const PERIOD_DAYS = { day: 1, month: 30, quarter: 90, half_year: 180, year: 365 };

export function perDayPrice(price, period) {
  const days = PERIOD_DAYS[period] || 30;
  return Number(price) / days;
}

export function generateMembershipCode() {
  const digits = String(Math.floor(10000 + Math.random() * 90000));
  return `MEM-${digits}`;
}

function toYmd(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function todayYmd() {
  return toYmd(new Date());
}

// Adds a period's length to a starting date, returning a YYYY-MM-DD string.
export function computeExpiry(period, startDate = new Date()) {
  const d = new Date(startDate);
  if (period === "day") d.setDate(d.getDate() + 1);
  else if (period === "month") d.setMonth(d.getMonth() + 1);
  else if (period === "quarter") d.setMonth(d.getMonth() + 3);
  else if (period === "half_year") d.setMonth(d.getMonth() + 6);
  else if (period === "year") d.setFullYear(d.getFullYear() + 1);
  return toYmd(d);
}

// Returns the user's active (started, unexpired, non-cancelled) membership, or null.
// This is the single "does this user have a universal pass" check used both
// when creating a booking and when a partner scans a membership QR.
export async function getActiveMembership(userId) {
  return queryOne(
    `SELECT * FROM user_memberships
     WHERE user_id = ? AND status = 'active' AND starts_at <= CURDATE() AND expires_at >= CURDATE()
     ORDER BY expires_at DESC LIMIT 1`,
    [userId]
  );
}

// The latest expiry across all of the user's non-cancelled memberships (including
// ones queued to start later), or null. A newly bought plan starts the day after
// this, so a plan bought while another is running is "executed" once it ends.
export async function getLatestExpiry(userId) {
  const row = await queryOne(
    `SELECT MAX(expires_at) AS latest FROM user_memberships
     WHERE user_id = ? AND status = 'active' AND expires_at >= CURDATE()`,
    [userId]
  );
  return row?.latest || null;
}
