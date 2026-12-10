import { query } from "@/lib/db";
import { requireAdmin, unauthorized } from "@/lib/adminAuth";
import { REFERRAL_DISCOUNT_PERCENT } from "@/lib/pricing";

export async function GET() {
  if (!(await requireAdmin())) return unauthorized();
  const referrals = await query(
    `SELECT r.id, r.discount_amount, r.created_at,
            ru.email AS referrer_email, ru.referral_code,
            nu.email AS referred_email
     FROM referrals r
     JOIN users ru ON ru.id = r.referrer_user_id
     JOIN users nu ON nu.id = r.referred_user_id
     ORDER BY r.created_at DESC LIMIT 200`
  );
  return Response.json({ referrals, discountPercent: REFERRAL_DISCOUNT_PERCENT });
}
