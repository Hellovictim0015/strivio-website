import { cookies } from "next/headers";
import { getAuthFromCookieStore } from "@/lib/auth";
import { queryOne } from "@/lib/db";
import { quotePlan, publicQuote } from "@/lib/pricing";

// Price preview for the checkout popup (applies the discount banner + optional code).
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
  return Response.json({ quote: publicQuote(quote) });
}
