// Normalises a time typed/picked by a partner to 24-hour "HH:MM". Accepts "06:00",
// "6:00", "6:00 AM", "6 pm". Returns null if it isn't a real time (e.g. "10:99").
export function normalizeTime(value) {
  if (value == null) return null;
  const raw = value.toString().trim();
  if (!raw) return null;
  const m = raw.match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/i);
  if (!m) return null;
  let h = Number(m[1]);
  const min = m[2] != null ? Number(m[2]) : 0;
  const ap = m[3]?.toLowerCase();
  if (min > 59) return null;
  if (ap) {
    if (h < 1 || h > 12) return null;
    if (ap === "pm" && h !== 12) h += 12;
    if (ap === "am" && h === 12) h = 0;
  } else if (h > 23) {
    return null;
  }
  return `${String(h).padStart(2, "0")}:${String(min).padStart(2, "0")}`;
}

// "18:30" -> "6:30 PM" for display; leaves anything unrecognised untouched.
export function formatTime12(value) {
  const t = normalizeTime(value);
  if (!t) return value || "";
  const [h, m] = t.split(":").map(Number);
  const ap = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${ap}`;
}
