import { query, queryOne } from "@/lib/db";
import { requireAdmin, unauthorized } from "@/lib/adminAuth";
import { normalizeCode } from "@/lib/pricing";

export async function GET() {
  if (!(await requireAdmin())) return unauthorized();
  const coupons = await query("SELECT * FROM coupons ORDER BY created_at DESC");
  return Response.json({ coupons });
}

export async function POST(request) {
  if (!(await requireAdmin())) return unauthorized();
  const body = await request.json().catch(() => ({}));
  const code = normalizeCode(body.code);
  const description = body.description?.toString().trim() || null;
  const type = body.discountType === "flat" ? "flat" : "percent";
  const value = Number(body.discountValue);
  const maxUses = body.maxUses === "" || body.maxUses == null ? null : Number(body.maxUses);
  const expiresAt = body.expiresAt?.toString().trim() || null;

  if (!/^[A-Z0-9_-]{3,30}$/.test(code)) {
    return Response.json({ error: "Code must be 3-30 letters/numbers" }, { status: 400 });
  }
  if (!Number.isFinite(value) || value <= 0 || (type === "percent" && value > 100)) {
    return Response.json({ error: "Please enter a valid discount value" }, { status: 400 });
  }
  if (maxUses != null && (!Number.isInteger(maxUses) || maxUses < 1)) {
    return Response.json({ error: "Max uses must be a whole number" }, { status: 400 });
  }
  if (await queryOne("SELECT id FROM coupons WHERE code = ?", [code])) {
    return Response.json({ error: "A coupon with this code already exists" }, { status: 409 });
  }

  const result = await query(
    "INSERT INTO coupons (code, description, discount_type, discount_value, max_uses, expires_at, status) VALUES (?, ?, ?, ?, ?, ?, 'active')",
    [code, description, type, value, maxUses, expiresAt]
  );
  const coupon = await queryOne("SELECT * FROM coupons WHERE id = ?", [result.insertId]);
  return Response.json({ coupon }, { status: 201 });
}
