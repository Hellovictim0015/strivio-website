import { cookies } from "next/headers";
import { getAuthFromCookieStore } from "@/lib/auth";
import { query, queryOne } from "@/lib/db";

// Organiser closes their lobby.
export async function DELETE(request, { params }) {
  const cookieStore = await cookies();
  const auth = await getAuthFromCookieStore(cookieStore, "user");
  if (!auth) return Response.json({ error: "Not authenticated" }, { status: 401 });

  const { id } = await params;
  const lobby = await queryOne("SELECT id, creator_user_id FROM lobbies WHERE id = ?", [id]);
  if (!lobby) return Response.json({ error: "Lobby not found" }, { status: 404 });
  if (lobby.creator_user_id !== auth.id) return Response.json({ error: "Only the organiser can close this lobby" }, { status: 403 });

  await query("UPDATE lobbies SET status = 'closed' WHERE id = ?", [id]);
  return Response.json({ ok: true });
}
