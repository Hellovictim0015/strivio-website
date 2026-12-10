import { query, queryOne } from "@/lib/db";
import { requireAdmin, unauthorized } from "@/lib/adminAuth";

export async function GET() {
  if (!(await requireAdmin())) return unauthorized();
  const promotions = await query("SELECT * FROM promotions ORDER BY created_at DESC");
  return Response.json({ promotions });
}

export async function POST(request) {
  if (!(await requireAdmin())) return unauthorized();
  const body = await request.json().catch(() => ({}));
  const title = body.title?.toString().trim();
  const subtitle = body.subtitle?.toString().trim() || null;
  const percent = Number(body.discountPercent);
  const startsAt = body.startsAt?.toString().trim() || null;
  const endsAt = body.endsAt?.toString().trim() || null;

  if (!title) return Response.json({ error: "Banner title is required" }, { status: 400 });
  if (!Number.isFinite(percent) || percent <= 0 || percent > 90) {
    return Response.json({ error: "Discount must be between 1 and 90 percent" }, { status: 400 });
  }
  if (startsAt && endsAt && endsAt < startsAt) {
    return Response.json({ error: "End date must be after the start date" }, { status: 400 });
  }

  const result = await query(
    "INSERT INTO promotions (title, subtitle, discount_percent, starts_at, ends_at, status) VALUES (?, ?, ?, ?, ?, 'active')",
    [title, subtitle, percent, startsAt, endsAt]
  );
  const promotion = await queryOne("SELECT * FROM promotions WHERE id = ?", [result.insertId]);
  return Response.json({ promotion }, { status: 201 });
}
