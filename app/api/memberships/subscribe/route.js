import { cookies } from "next/headers";
import { getAuthFromCookieStore } from "@/lib/auth";
import { query, queryOne } from "@/lib/db";
import { generateMembershipCode, computeExpiry, getLatestExpiry, todayYmd } from "@/lib/membership";
import { quotePlan } from "@/lib/pricing";

function ymd(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export async function POST(request) {
  const cookieStore = await cookies();
  const auth = await getAuthFromCookieStore(cookieStore, "user");
  if (!auth) return Response.json({ error: "Not authenticated" }, { status: 401 });

  const body = await request.json().catch(() => ({}));
  const planId = Number(body.planId);
  if (!Number.isFinite(planId)) return Response.json({ error: "planId is required" }, { status: 400 });

  const plan = await queryOne("SELECT * FROM membership_plans WHERE id = ? AND status = 'active'", [planId]);
  if (!plan) return Response.json({ error: "This membership plan is not available" }, { status: 404 });

  const quote = await quotePlan({ plan, userId: auth.id, code: body.code });
  if (body.code && quote.codeError) {
    return Response.json({ error: quote.codeError }, { status: 400 });
  }

  let membershipCode = generateMembershipCode();
  for (let i = 0; i < 5; i++) {
    const clash = await queryOne("SELECT id FROM user_memberships WHERE membership_code = ?", [membershipCode]);
    if (!clash) break;
    membershipCode = generateMembershipCode();
  }

  // If the user already has a plan running (or queued), the new plan starts the
  // day after it ends — so e.g. a day pass bought now is used once the current plan runs out.
  const latestExpiry = await getLatestExpiry(auth.id);
  let startDate = new Date();
  if (latestExpiry) {
    const next = new Date(`${latestExpiry}T00:00:00`);
    next.setDate(next.getDate() + 1);
    if (next > startDate) startDate = next;
  }
  const startsAt = ymd(startDate);
  const expiresAt = computeExpiry(plan.period, startDate);
  const discountAmount = Math.round((quote.basePrice - quote.finalPrice) * 100) / 100;

  const result = await query(
    `INSERT INTO user_memberships
       (membership_code, user_id, membership_plan_id, plan_name, period, price, original_price, discount_amount, coupon_code, starts_at, expires_at, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active')`,
    [
      membershipCode,
      auth.id,
      plan.id,
      plan.name,
      plan.period,
      quote.finalPrice,
      quote.basePrice,
      discountAmount,
      quote.code?.code || null,
      startsAt,
      expiresAt,
    ]
  );

  if (quote._coupon) {
    await query("UPDATE coupons SET used_count = used_count + 1 WHERE id = ?", [quote._coupon.id]);
  }
  if (quote._referrerId) {
    await query("UPDATE users SET referred_by = ? WHERE id = ? AND referred_by IS NULL", [quote._referrerId, auth.id]);
    await query(
      "INSERT IGNORE INTO referrals (referrer_user_id, referred_user_id, membership_id, discount_amount) VALUES (?, ?, ?, ?)",
      [quote._referrerId, auth.id, result.insertId, quote.code?.amount || 0]
    );
  }

  const membership = await queryOne("SELECT * FROM user_memberships WHERE id = ?", [result.insertId]);
  return Response.json({ membership, queued: startsAt > todayYmd() }, { status: 201 });
}
