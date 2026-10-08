import { cookies } from "next/headers";
import { getAuthFromCookieStore } from "@/lib/auth";
import { query, queryOne } from "@/lib/db";
import { MEMBERSHIP_PERIODS } from "@/lib/membership";

async function requireAdmin() {
  const cookieStore = await cookies();
  return getAuthFromCookieStore(cookieStore, "admin");
}

export async function PUT(request, { params }) {
  const auth = await requireAdmin();
  if (!auth) return Response.json({ error: "Not authenticated" }, { status: 401 });

  const { id } = await params;
  const plan = await queryOne("SELECT * FROM membership_plans WHERE id = ?", [id]);
  if (!plan) return Response.json({ error: "Plan not found" }, { status: 404 });

  const body = await request.json().catch(() => ({}));
  const name = body.name?.toString().trim() || plan.name;
  const period = body.period?.toString().trim() || plan.period;
  const price = body.price !== undefined ? Number(body.price) : plan.price;
  const description = body.description !== undefined ? body.description?.toString().trim() || null : plan.description;
  const status = body.status?.toString().trim() || plan.status;

  if (!MEMBERSHIP_PERIODS.includes(period)) return Response.json({ error: "Invalid period" }, { status: 400 });
  if (!Number.isFinite(price) || price < 0) return Response.json({ error: "Please enter a valid price" }, { status: 400 });
  if (!["active", "inactive"].includes(status)) return Response.json({ error: "Invalid status" }, { status: 400 });

  await query(
    "UPDATE membership_plans SET name = ?, period = ?, price = ?, description = ?, status = ? WHERE id = ?",
    [name, period, price, description, status, id]
  );

  const updated = await queryOne("SELECT * FROM membership_plans WHERE id = ?", [id]);
  return Response.json({ plan: updated });
}

// Soft-deletes (deactivates) rather than hard-deleting, since existing user_memberships reference it.
export async function DELETE(request, { params }) {
  const auth = await requireAdmin();
  if (!auth) return Response.json({ error: "Not authenticated" }, { status: 401 });

  const { id } = await params;
  const plan = await queryOne("SELECT id FROM membership_plans WHERE id = ?", [id]);
  if (!plan) return Response.json({ error: "Plan not found" }, { status: 404 });

  await query("UPDATE membership_plans SET status = 'inactive' WHERE id = ?", [id]);
  return Response.json({ message: "Plan deactivated" });
}
