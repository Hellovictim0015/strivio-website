export const USER_PROFILE_COLUMNS =
  "id, email, name, phone, gender, dob, city, pincode, fitness_goal, referral_code, status, profile_completed_at, created_at";

// A user's profile counts as complete once they've given at least a name and phone.
export function isProfileComplete(user) {
  return !!(user?.name && user?.phone);
}
