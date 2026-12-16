import { admin, sendPending } from "@/lib/server";

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return new Response("Unauthorized", { status: 401 });
  const { error } = await admin().rpc("queue_due_reminders");
  if (error) return Response.json({ error: error.message }, { status: 500 });
  return Response.json({ sent: await sendPending() });
}
