import { query } from "@/lib/db";
import { getActivePromotion } from "@/lib/pricing";
import { PERIOD_DAYS } from "@/lib/membership";

// Public: active membership plans shown on /pricing, with the running discount
// banner (if any) already applied to each price.
export async function GET() {
  const plans = await query(
    `SELECT id, name, period, price, description FROM membership_plans WHERE status = 'active'
     ORDER BY FIELD(period, 'day','month','quarter','half_year','year'), price ASC`
  );
  const promotion = await getActivePromotion();
  const percent = promotion ? Number(promotion.discount_percent) : 0;

  const withPrices = plans.map((p) => {
    const base = Number(p.price);
    const final = Math.round(base * (1 - percent / 100) * 100) / 100;
    const days = PERIOD_DAYS[p.period] || 30;
    return { ...p, price: base, final_price: final, per_day: Math.round((final / days) * 100) / 100 };
  });

  return Response.json({
    plans: withPrices,
    promotion: promotion
      ? { title: promotion.title, subtitle: promotion.subtitle, discount_percent: percent, ends_at: promotion.ends_at }
      : null,
  });
}
