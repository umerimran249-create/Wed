"use client";
import { useEffect, useState } from "react";
import { db, check } from "@/lib/db";
import type { Props } from "./types";

type Note = { id: string; title: string; body: string; read: boolean; created_at: string };

function key(s: string) {
  const b = atob((s + "=".repeat((4 - (s.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(b, (c) => c.charCodeAt(0));
}

export default function Alerts({ me }: Props) {
  const [notes, setNotes] = useState<Note[]>([]);
  const [status, setStatus] = useState("");
  useEffect(() => {
    db.from("notifications").select("*").order("created_at", { ascending: false }).limit(50).then(({ data }) => {
      setNotes(data ?? []);
      db.from("notifications").update({ read: true }).eq("user_id", me.user_id).eq("read", false).then();
    });
  }, [me.user_id]);

  async function enable() {
    const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
    if (!("PushManager" in window)) return setStatus("On iPhone, add the app to your Home Screen first, then open it from the icon.");
    if (!pub) return setStatus("Alerts are not set up on the server yet.");
    if ((await Notification.requestPermission()) !== "granted") return setStatus("Alerts are blocked. Allow them in your phone settings.");
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key(pub) });
    const r = check(await db.from("push_subscriptions").upsert({ endpoint: sub.endpoint, subscription: sub.toJSON() }));
    if (!r.error) setStatus("Alerts are on for this phone.");
  }

  return (
    <div className="space-y-3">
      <h1 className="text-3xl text-wine">Alerts</h1>
      <button className="btn w-full" onClick={enable}>Enable alerts on this phone</button>
      {status && <p className="text-sm" role="status">{status}</p>}
      {notes.map((n) => (
        <div key={n.id} className={`card ${n.read ? "" : "border-l-4 border-gold"}`}><b>{n.title}</b><p className="text-sm">{n.body}</p><p className="text-xs text-black/40">{new Date(n.created_at).toLocaleString("en-GB")}</p></div>
      ))}
      {!notes.length && <p className="card text-sm text-black/50">Nothing yet.</p>}
    </div>
  );
}
