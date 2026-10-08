import { query } from "@/lib/db";

// Public: active membership plans shown on /pricing.
export async function GET() {
  const plans = await query(
    "SELECT id, name, period, price, description FROM membership_plans WHERE status = 'active' ORDER BY price ASC"
  );
  return Response.json({ plans });
}
