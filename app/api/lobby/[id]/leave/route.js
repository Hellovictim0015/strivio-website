import { cookies } from "next/headers";
import { getAuthFromCookieStore } from "@/lib/auth";
import { query, queryOne } from "@/lib/db";

export async function POST(request, { params }) {
  const cookieStore = await cookies();
  const auth = await getAuthFromCookieStore(cookieStore, "user");
  if (!auth) return Response.json({ error: "Not authenticated" }, { status: 401 });

  const { id } = await params;
  const lobby = await queryOne("SELECT id, creator_user_id, status FROM lobbies WHERE id = ?", [id]);
  if (!lobby) return Response.json({ error: "Lobby not found" }, { status: 404 });
  if (lobby.creator_user_id === auth.id) {
    return Response.json({ error: "You organise this lobby — close it instead of leaving" }, { status: 400 });
  }

  await query("DELETE FROM lobby_players WHERE lobby_id = ? AND user_id = ?", [id, auth.id]);
  if (lobby.status === "full") await query("UPDATE lobbies SET status = 'open' WHERE id = ?", [id]);
  return Response.json({ ok: true });
}
