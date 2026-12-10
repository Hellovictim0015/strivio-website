import { cookies } from "next/headers";
import { getAuthFromCookieStore } from "./auth";

export async function requireAdmin() {
  const cookieStore = await cookies();
  return getAuthFromCookieStore(cookieStore, "admin");
}

export const unauthorized = () => Response.json({ error: "Not authenticated" }, { status: 401 });
