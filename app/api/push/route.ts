import { admin, member, sendPending } from "@/lib/server";

export async function POST(req: Request) {
  const me = await member(req);
  if (!me) return Response.json({ error: "Sign in first" }, { status: 401 });
  const { data } = await admin().from("members").select("user_id").eq("wedding_id", me.wedding_id);
  return Response.json({ sent: await sendPending((data ?? []).map((m) => m.user_id)) });
}
