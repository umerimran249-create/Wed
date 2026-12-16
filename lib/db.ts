import { createClient } from "@supabase/supabase-js";

export const db = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || "http://localhost:54321",
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "missing-key"
);

export type Me = { user_id: string; wedding_id: string; role: "bride" | "groom"; name: string };
export type Wedding = { id: string; wedding_date: string; city: string; budget: number; invite_code: string };
export type Task = { id: string; event_id: string | null; title: string; owner: "bride" | "groom" | "both"; private: boolean; due: string | null; cost: number; done: boolean; created_by: string };
export type Event = { id: string; name: string; date: string | null };
export type Product = { id: string; query: string; title: string; price: string | null; shop: string | null; address: string | null; url: string; image: string | null; saved: boolean; checked_at: string };

export const today = () => new Date().toLocaleDateString("en-CA");
export const rs = (n: number) => "Rs " + Number(n || 0).toLocaleString("en-PK");

export async function authFetch(url: string, body?: unknown) {
  const { data } = await db.auth.getSession();
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${data.session?.access_token}` },
    body: JSON.stringify(body ?? {}),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error || "Something went wrong");
  return json;
}
// send any queued alerts to phones
export const flushPush = () => authFetch("/api/push").catch(() => {});
export const check = <T extends { error: { message: string } | null }>(r: T) => {
  if (r.error) alert(r.error.message);
  return r;
};
