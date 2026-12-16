import { createClient } from "@supabase/supabase-js";
import * as webpush from "web-push";

export const admin = () =>
  createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });

export async function member(req: Request) {
  const token = req.headers.get("authorization")?.replace("Bearer ", "");
  if (!token) return null;
  const a = admin();
  const { data } = await a.auth.getUser(token);
  if (!data.user) return null;
  const { data: m } = await a.from("members").select("*, weddings(city)").eq("user_id", data.user.id).maybeSingle();
  return m;
}

export async function sendPending(userIds?: string[]) {
  const { NEXT_PUBLIC_VAPID_PUBLIC_KEY: pub, VAPID_PRIVATE_KEY: priv, VAPID_SUBJECT: subject } = process.env;
  if (!pub || !priv) return 0;
  webpush.setVapidDetails(subject || "mailto:admin@example.com", pub, priv);
  const a = admin();
  // claim rows first so two requests cannot send the same alert twice
  let q = a.from("notifications").update({ pushed_at: new Date().toISOString() }).is("pushed_at", null);
  if (userIds) q = q.in("user_id", userIds);
  const { data: notes } = await q.select();
  for (const n of notes ?? []) {
    const { data: subs } = await a.from("push_subscriptions").select("*").eq("user_id", n.user_id);
    for (const s of subs ?? []) {
      try {
        await webpush.sendNotification(s.subscription, JSON.stringify({ title: n.title, body: n.body }));
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) await a.from("push_subscriptions").delete().eq("endpoint", s.endpoint);
      }
    }
  }
  return notes?.length ?? 0;
}
