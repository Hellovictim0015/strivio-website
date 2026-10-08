import { cookies } from "next/headers";
import { getAuthFromCookieStore } from "@/lib/auth";
import { query, queryOne } from "@/lib/db";
import { generateMembershipCode, computeExpiry } from "@/lib/membership";

export async function POST(request) {
  const cookieStore = await cookies();
  const auth = await getAuthFromCookieStore(cookieStore, "user");
  if (!auth) return Response.json({ error: "Not authenticated" }, { status: 401 });

  const body = await request.json().catch(() => ({}));
  const planId = Number(body.planId);
  if (!Number.isFinite(planId)) return Response.json({ error: "planId is required" }, { status: 400 });

  const plan = await queryOne("SELECT * FROM membership_plans WHERE id = ? AND status = 'active'", [planId]);
  if (!plan) return Response.json({ error: "This membership plan is not available" }, { status: 404 });

  let membershipCode = generateMembershipCode();
  for (let i = 0; i < 5; i++) {
    const clash = await queryOne("SELECT id FROM user_memberships WHERE membership_code = ?", [membershipCode]);
    if (!clash) break;
    membershipCode = generateMembershipCode();
  }

  const startsAt = new Date().toISOString().slice(0, 10);
  const expiresAt = computeExpiry(plan.period, new Date());

  const result = await query(
    `INSERT INTO user_memberships (membership_code, user_id, membership_plan_id, plan_name, period, price, starts_at, expires_at, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'active')`,
    [membershipCode, auth.id, plan.id, plan.name, plan.period, plan.price, startsAt, expiresAt]
  );

  const membership = await queryOne("SELECT * FROM user_memberships WHERE id = ?", [result.insertId]);
  return Response.json({ membership }, { status: 201 });
}
