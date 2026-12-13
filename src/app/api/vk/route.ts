import { createHmac } from "node:crypto";
import { connection } from "next/server";
import { dateKeyFor } from "@/lib/daily";

/**
 * GET /api/vk: today's visitor key for usage stats.
 *
 * A short code made from this request's network address and browser, mixed
 * with a secret (VISITOR_SALT) and today's date. It lets the admin stats
 * count fresh browsers on the same network and device (private tabs, in-app
 * browsers) as one visitor for the day. The address itself is never stored
 * or logged, the code can't be turned back into it, and it changes every day.
 * Without VISITOR_SALT it answers 204 and the game logs without one.
 */
export async function GET(req: Request) {
  await connection(); // per request, never prerendered
  const salt = process.env.VISITOR_SALT;
  if (!salt) return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
  const ip = (req.headers.get("x-forwarded-for")?.split(",")[0] ?? req.headers.get("x-real-ip") ?? "").trim();
  const ua = req.headers.get("user-agent") ?? "";
  const vk = createHmac("sha256", salt).update(`${dateKeyFor(new Date())}|${ip}|${ua}`).digest("hex").slice(0, 16);
  return Response.json({ vk }, { headers: { "Cache-Control": "no-store" } });
}
