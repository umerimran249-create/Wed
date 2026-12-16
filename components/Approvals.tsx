"use client";
import { useCallback, useEffect, useState } from "react";
import { db, flushPush, check } from "@/lib/db";
import type { Props } from "./types";

type Comment = { id: string; user_id: string; body: string; created_at: string };
type Approval = { id: string; from_user: string; title: string; note: string | null; link: string | null; image: string | null; photo_path: string | null; status: string; comments: Comment[]; photo?: string };
const colors: Record<string, string> = { pending: "bg-amber-100", approved: "bg-green-100", rejected: "bg-red-100", changes: "bg-blue-100" };

export default function Approvals({ me, partner }: Props) {
  const [items, setItems] = useState<Approval[]>([]);
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    const { data } = await db.from("approvals").select("*, comments(*)").order("created_at", { ascending: false }).order("created_at", { referencedTable: "comments" });
    const rows = (data ?? []) as Approval[];
    await Promise.all(rows.filter((r) => r.photo_path).map(async (r) => {
      r.photo = (await db.storage.from("photos").createSignedUrl(r.photo_path!, 3600)).data?.signedUrl;
    }));
    setItems(rows);
  }, []);
  useEffect(() => { load(); const t = setInterval(load, 20000); return () => clearInterval(t); }, [load]);

  async function send(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const file = f.get("photo") as File;
    setBusy(true);
    let photo_path: string | null = null;
    if (file?.size) {
      photo_path = `${me.wedding_id}/${crypto.randomUUID()}.${file.name.split(".").pop()}`;
      const up = check(await db.storage.from("photos").upload(photo_path, file));
      if (up.error) return setBusy(false);
    }
    const r = check(await db.from("approvals").insert({ title: f.get("title"), note: f.get("note") || null, link: f.get("link") || null, photo_path }));
    if (!r.error) { form.reset(); flushPush(); load(); }
    setBusy(false);
  }
  async function act(q: PromiseLike<{ error: { message: string } | null }>) { check(await q); flushPush(); load(); }
  const comment = (id: string, body: string) => act(db.from("comments").insert({ approval_id: id, body }));

  return (
    <div className="space-y-3">
      <h1 className="text-3xl text-wine">Approvals</h1>
      {!partner && <p className="card text-sm">Ask your partner to join first. Your invite code is on Home.</p>}
      <details className="card">
        <summary className="font-medium text-wine">+ Send something for approval</summary>
        <form onSubmit={send} className="mt-3 space-y-2">
          <input className="field" name="title" placeholder="Title" required />
          <textarea className="field" name="note" placeholder="Note" />
          <input className="field" name="link" type="url" placeholder="Link (optional)" />
          <input className="field" name="photo" type="file" accept="image/*" />
          <button className="btn w-full" disabled={busy}>Send</button>
        </form>
      </details>
      {items.map((a) => (
        <article key={a.id} className="card space-y-2">
          <div className="flex justify-between gap-2 text-xs text-black/50"><span>From {a.from_user === me.user_id ? "you" : partner?.name}</span><span className={`rounded-full px-2 py-0.5 text-ink ${colors[a.status]}`}>{a.status === "changes" ? "changes requested" : a.status}</span></div>
          <h3 className="text-lg">{a.title}</h3>
          {(a.photo || a.image) && <img src={a.photo || a.image!} alt="" referrerPolicy="no-referrer" className="max-h-80 w-full rounded-xl object-cover" />}
          {a.note && <p className="text-sm">{a.note}</p>}
          {a.link && <a className="text-sm text-wine underline" href={a.link} target="_blank" rel="noreferrer">Open link</a>}
          {a.from_user !== me.user_id && <div className="flex gap-2">
            {[["approved", "Approve"], ["changes", "Ask changes"], ["rejected", "Reject"]].map(([s, label]) => (
              <button key={s} className={a.status === s ? "btn !px-3 !py-2 text-sm" : "ghost"} onClick={() => act(db.from("approvals").update({ status: s }).eq("id", a.id))}>{label}</button>
            ))}
          </div>}
          {a.comments.map((c) => <p key={c.id} className="rounded-xl bg-ivory px-3 py-2 text-sm"><b>{c.user_id === me.user_id ? "You" : partner?.name}: </b>{c.body}</p>)}
          <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); const f = e.currentTarget; comment(a.id, String(new FormData(f).get("c"))); f.reset(); }}>
            <input className="field" name="c" placeholder="Feedback…" required /><button className="ghost">Send</button>
          </form>
          {a.from_user === me.user_id && <button className="text-xs text-black/40" onClick={() => confirm("Remove this request?") && act(db.from("approvals").delete().eq("id", a.id))}>Remove</button>}
        </article>
      ))}
    </div>
  );
}
