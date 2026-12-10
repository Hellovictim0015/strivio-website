import { query, queryOne } from "@/lib/db";
import { requireAdmin, unauthorized } from "@/lib/adminAuth";

export async function PUT(request, { params }) {
  if (!(await requireAdmin())) return unauthorized();
  const { id } = await params;
  const coupon = await queryOne("SELECT * FROM coupons WHERE id = ?", [id]);
  if (!coupon) return Response.json({ error: "Coupon not found" }, { status: 404 });

  const body = await request.json().catch(() => ({}));
  const status = body.status?.toString().trim() || coupon.status;
  if (!["active", "inactive"].includes(status)) return Response.json({ error: "Invalid status" }, { status: 400 });

  await query("UPDATE coupons SET status = ? WHERE id = ?", [status, id]);
  return Response.json({ coupon: await queryOne("SELECT * FROM coupons WHERE id = ?", [id]) });
}

export async function DELETE(request, { params }) {
  if (!(await requireAdmin())) return unauthorized();
  const { id } = await params;
  await query("DELETE FROM coupons WHERE id = ?", [id]);
  return Response.json({ ok: true });
}
