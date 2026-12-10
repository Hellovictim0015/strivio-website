import { randomBytes } from "crypto";
import { query, queryOne } from "./db";

// Flat discount a new member gets for using a friend's referral code on their first plan.
export const REFERRAL_DISCOUNT_PERCENT = 10;

export function normalizeCode(code) {
  return (code || "").toString().trim().toUpperCase();
}

// Returns the currently running admin discount banner (a % off every plan), or null.
export async function getActivePromotion() {
  return queryOne(
    `SELECT id, title, subtitle, discount_percent, starts_at, ends_at
     FROM promotions
     WHERE status = 'active' AND discount_percent > 0
       AND (starts_at IS NULL OR starts_at <= CURDATE())
       AND (ends_at IS NULL OR ends_at >= CURDATE())
     ORDER BY discount_percent DESC, id DESC LIMIT 1`
  );
}

function round2(n) {
  return Math.round(n * 100) / 100;
}

// Generates a unique referral code for a user, saving it if they don't have one.
export async function ensureReferralCode(userId) {
  const user = await queryOne("SELECT referral_code FROM users WHERE id = ?", [userId]);
  if (user?.referral_code) return user.referral_code;
  for (let i = 0; i < 10; i++) {
    const code = "STR" + randomBytes(3).toString("hex").toUpperCase();
    const clash = await queryOne("SELECT id FROM users WHERE referral_code = ?", [code]);
    if (clash) continue;
    await query("UPDATE users SET referral_code = ? WHERE id = ? AND referral_code IS NULL", [code, userId]);
    const fresh = await queryOne("SELECT referral_code FROM users WHERE id = ?", [userId]);
    return fresh?.referral_code || code;
  }
  return null;
}

// Works out what a user would pay for a plan: admin banner discount first, then
// an optional coupon / referral code on top. Never throws for a bad code — it
// returns { codeError } so the checkout popup can show it.
export async function quotePlan({ plan, userId, code }) {
  const basePrice = Number(plan.price);
  const promotion = await getActivePromotion();

  let promoAmount = 0;
  if (promotion) promoAmount = round2((basePrice * Number(promotion.discount_percent)) / 100);
  const afterPromo = Math.max(0, round2(basePrice - promoAmount));

  const result = {
    basePrice,
    promotion: promotion ? { title: promotion.title, percent: Number(promotion.discount_percent), amount: promoAmount } : null,
    afterPromo,
    code: null,
    codeError: null,
    finalPrice: afterPromo,
    _coupon: null,
    _referrerId: null,
  };

  const normalized = normalizeCode(code);
  if (!normalized) return result;

  const coupon = await queryOne("SELECT * FROM coupons WHERE code = ?", [normalized]);
  if (coupon) {
    if (coupon.status !== "active") {
      result.codeError = "This coupon is no longer active";
    } else if (coupon.expires_at && coupon.expires_at < new Date().toISOString().slice(0, 10)) {
      result.codeError = "This coupon has expired";
    } else if (coupon.max_uses != null && coupon.used_count >= coupon.max_uses) {
      result.codeError = "This coupon has reached its usage limit";
    } else {
      const value = Number(coupon.discount_value);
      const amount = coupon.discount_type === "percent" ? round2((afterPromo * value) / 100) : value;
      const applied = Math.min(afterPromo, amount);
      result.code = {
        code: coupon.code,
        kind: "coupon",
        label: coupon.discount_type === "percent" ? `${value}% off` : `₹${value} off`,
        amount: applied,
      };
      result.finalPrice = Math.max(0, round2(afterPromo - applied));
      result._coupon = coupon;
    }
    return result;
  }

  // Not a coupon — maybe another user's referral code.
  const referrer = await queryOne("SELECT id FROM users WHERE referral_code = ?", [normalized]);
  if (!referrer) {
    result.codeError = "Invalid code";
    return result;
  }
  if (referrer.id === userId) {
    result.codeError = "You can't use your own referral code";
    return result;
  }
  const me = await queryOne("SELECT referred_by FROM users WHERE id = ?", [userId]);
  const prior = await queryOne("SELECT id FROM user_memberships WHERE user_id = ? LIMIT 1", [userId]);
  if (me?.referred_by || prior) {
    result.codeError = "Referral codes only work on your first membership";
    return result;
  }
  const applied = Math.min(afterPromo, round2((afterPromo * REFERRAL_DISCOUNT_PERCENT) / 100));
  result.code = { code: normalized, kind: "referral", label: `${REFERRAL_DISCOUNT_PERCENT}% referral discount`, amount: applied };
  result.finalPrice = Math.max(0, round2(afterPromo - applied));
  result._referrerId = referrer.id;
  return result;
}

// Strips the internal fields before sending a quote to the browser.
export function publicQuote(q) {
  const { _coupon, _referrerId, ...rest } = q;
  return rest;
}
