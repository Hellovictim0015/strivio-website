import { query, queryOne } from "@/lib/db";
import { requireAdmin, unauthorized } from "@/lib/adminAuth";

export async function PUT(request, { params }) {
  if (!(await requireAdmin())) return unauthorized();
  const { id } = await params;
  const promo = await queryOne("SELECT * FROM promotions WHERE id = ?", [id]);
  if (!promo) return Response.json({ error: "Banner not found" }, { status: 404 });

  const body = await request.json().catch(() => ({}));
  const status = body.status?.toString().trim() || promo.status;
  if (!["active", "inactive"].includes(status)) return Response.json({ error: "Invalid status" }, { status: 400 });

  await query("UPDATE promotions SET status = ? WHERE id = ?", [status, id]);
  return Response.json({ promotion: await queryOne("SELECT * FROM promotions WHERE id = ?", [id]) });
}

export async function DELETE(request, { params }) {
  if (!(await requireAdmin())) return unauthorized();
  const { id } = await params;
  await query("DELETE FROM promotions WHERE id = ?", [id]);
  return Response.json({ ok: true });
}
