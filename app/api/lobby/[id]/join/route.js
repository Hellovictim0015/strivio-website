import { cookies } from "next/headers";
import { getAuthFromCookieStore } from "@/lib/auth";
import { query, queryOne } from "@/lib/db";

export async function POST(request, { params }) {
  const cookieStore = await cookies();
  const auth = await getAuthFromCookieStore(cookieStore, "user");
  if (!auth) return Response.json({ error: "Not authenticated" }, { status: 401 });

  const { id } = await params;
  const lobby = await queryOne("SELECT * FROM lobbies WHERE id = ?", [id]);
  if (!lobby || lobby.status === "closed") return Response.json({ error: "This lobby is no longer open" }, { status: 404 });

  const already = await queryOne("SELECT id FROM lobby_players WHERE lobby_id = ? AND user_id = ?", [id, auth.id]);
  if (already) return Response.json({ error: "You've already joined this lobby" }, { status: 409 });

  const count = await queryOne("SELECT COUNT(*) AS c FROM lobby_players WHERE lobby_id = ?", [id]);
  if (count.c >= lobby.players_needed) return Response.json({ error: "This lobby is full" }, { status: 409 });

  await query("INSERT INTO lobby_players (lobby_id, user_id) VALUES (?, ?)", [id, auth.id]);

  // Guard against two people grabbing the last spot at the same moment.
  const after = await queryOne("SELECT COUNT(*) AS c FROM lobby_players WHERE lobby_id = ?", [id]);
  if (after.c > lobby.players_needed) {
    await query("DELETE FROM lobby_players WHERE lobby_id = ? AND user_id = ?", [id, auth.id]);
    return Response.json({ error: "This lobby just filled up" }, { status: 409 });
  }
  if (after.c >= lobby.players_needed) await query("UPDATE lobbies SET status = 'full' WHERE id = ?", [id]);

  return Response.json({ ok: true, joined: after.c, needed: lobby.players_needed });
}
