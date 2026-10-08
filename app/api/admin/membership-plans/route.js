import { cookies } from "next/headers";
import { getAuthFromCookieStore } from "@/lib/auth";
import { query, queryOne } from "@/lib/db";
import { MEMBERSHIP_PERIODS } from "@/lib/membership";

async function requireAdmin() {
  const cookieStore = await cookies();
  return getAuthFromCookieStore(cookieStore, "admin");
}

export async function GET() {
  const auth = await requireAdmin();
  if (!auth) return Response.json({ error: "Not authenticated" }, { status: 401 });

  const plans = await query(
    `SELECT mp.*, (SELECT COUNT(*) FROM user_memberships um WHERE um.membership_plan_id = mp.id) AS subscriber_count
     FROM membership_plans mp ORDER BY mp.price ASC`
  );
  return Response.json({ plans });
}

export async function POST(request) {
  const auth = await requireAdmin();
  if (!auth) return Response.json({ error: "Not authenticated" }, { status: 401 });

  const body = await request.json().catch(() => ({}));
  const name = body.name?.toString().trim();
  const period = body.period?.toString().trim();
  const price = Number(body.price);
  const description = body.description?.toString().trim() || null;

  if (!name) return Response.json({ error: "Plan name is required" }, { status: 400 });
  if (!MEMBERSHIP_PERIODS.includes(period)) return Response.json({ error: "Invalid period" }, { status: 400 });
  if (!Number.isFinite(price) || price < 0) return Response.json({ error: "Please enter a valid price" }, { status: 400 });

  const result = await query(
    "INSERT INTO membership_plans (name, period, price, description, status) VALUES (?, ?, ?, ?, 'active')",
    [name, period, price, description]
  );

  const plan = await queryOne("SELECT * FROM membership_plans WHERE id = ?", [result.insertId]);
  return Response.json({ plan }, { status: 201 });
}
