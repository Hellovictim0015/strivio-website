import { cookies } from "next/headers";
import { getAuthFromCookieStore } from "@/lib/auth";
import { query, queryOne } from "@/lib/db";
import { ensureReferralCode } from "@/lib/pricing";
import { isProfileComplete, USER_PROFILE_COLUMNS } from "@/lib/userProfile";

async function loadUser(id) {
  return queryOne(`SELECT ${USER_PROFILE_COLUMNS} FROM users WHERE id = ?`, [id]);
}

export async function GET() {
  const cookieStore = await cookies();
  const auth = await getAuthFromCookieStore(cookieStore, "user");
  if (!auth) {
    return Response.json({ error: "Not authenticated" }, { status: 401 });
  }

  let user = await loadUser(auth.id);
  if (!user || user.status === "blocked") {
    return Response.json({ error: "Not authenticated" }, { status: 401 });
  }

  if (!user.referral_code) {
    await ensureReferralCode(user.id);
    user = await loadUser(auth.id);
  }

  return Response.json({ user: { ...user, profileComplete: isProfileComplete(user) } });
}

// Saves the profile details collected at first login (and editable later).
export async function PATCH(request) {
  const cookieStore = await cookies();
  const auth = await getAuthFromCookieStore(cookieStore, "user");
  if (!auth) return Response.json({ error: "Not authenticated" }, { status: 401 });

  const body = await request.json().catch(() => ({}));
  const str = (v) => (v == null ? null : v.toString().trim() || null);

  const name = str(body.name);
  const phone = str(body.phone);
  const gender = str(body.gender);
  const dob = str(body.dob);
  const city = str(body.city);
  const pincode = str(body.pincode);
  const fitnessGoal = str(body.fitnessGoal);

  if (!name) return Response.json({ error: "Please enter your name" }, { status: 400 });
  if (!phone || !/^[\d+\-\s()]{7,20}$/.test(phone)) {
    return Response.json({ error: "Please enter a valid phone number" }, { status: 400 });
  }
  if (dob) {
    const d = new Date(dob);
    const now = new Date();
    if (Number.isNaN(d.getTime()) || d > now || d.getFullYear() < 1900) {
      return Response.json({ error: "Please enter a valid date of birth" }, { status: 400 });
    }
  }
  if (gender && !["male", "female", "other"].includes(gender)) {
    return Response.json({ error: "Please select a valid gender" }, { status: 400 });
  }

  await query(
    `UPDATE users SET name = ?, phone = ?, gender = ?, dob = ?, city = ?, pincode = ?, fitness_goal = ?,
       profile_completed_at = COALESCE(profile_completed_at, NOW())
     WHERE id = ?`,
    [name, phone, gender, dob, city, pincode, fitnessGoal, auth.id]
  );

  const user = await loadUser(auth.id);
  return Response.json({ user: { ...user, profileComplete: isProfileComplete(user) } });
}
