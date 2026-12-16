"use client";
import { useCallback, useEffect, useState } from "react";
import { db, authFetch, flushPush, check, type Product } from "@/lib/db";
import type { Props } from "./types";

export default function Mood({ partner }: Props) {
  const [items, setItems] = useState<Product[]>([]);
  const [busy, setBusy] = useState(false);
  const [savedOnly, setSavedOnly] = useState(false);
  const [note, setNote] = useState("");
  const load = useCallback(async () => {
    const { data } = await db.from("products").select("*").order("checked_at", { ascending: false }).limit(200);
    setItems(data ?? []);
  }, []);
  useEffect(() => { load(); }, [load]);

  async function ask(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const text = String(new FormData(form).get("q")).trim();
    setBusy(true); setNote("Looking through shops. This can take up to a minute.");
    try {
      const r = await authFetch("/api/search", /^https?:\/\//i.test(text) ? { url: text } : { query: text });
      setNote(r.cached ? "You searched this today. The posts are below." : r.added ? `${r.added} new posts.` : "Nothing found. Try other words or paste a shop link.");
      if (r.added) form.reset();
      await load();
    } catch (err) { setNote((err as Error).message); }
    setBusy(false);
  }
  async function send(p: Product) {
    const r = check(await db.from("approvals").insert({
      title: p.title, note: [p.price, p.shop, p.address].filter(Boolean).join(" · "), link: p.url, image: p.image,
    }));
    if (!r.error) { flushPush(); setNote(`Sent to ${partner?.name}.`); }
  }
  const run = async (q: PromiseLike<{ error: { message: string } | null }>) => { check(await q); load(); };
  const shown = items.filter((p) => !savedOnly || p.saved);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between"><h1 className="text-3xl text-wine">Mood board</h1><button className="ghost" onClick={() => setSavedOnly(!savedOnly)}>{savedOnly ? "Show all" : "♥ Saved"}</button></div>
      <form onSubmit={ask} className="flex gap-2">
        <input className="field" name="q" placeholder="Maroon lehnga under 150,000, or paste a link" required />
        <button className="btn" disabled={busy}>{busy ? "…" : "Ask"}</button>
      </form>
      {note && <p className="text-sm text-black/60" role="status">{note}</p>}
      {shown.map((p) => (
        <article key={p.id} className="card overflow-hidden !p-0">
          <header className="px-4 py-3 text-sm"><b>{p.shop}</b><span className="block text-xs text-black/50">{p.address || p.query}</span></header>
          {p.image && <img src={p.image} alt={p.title} loading="lazy" referrerPolicy="no-referrer" className="aspect-square w-full object-cover" onError={(e) => (e.currentTarget.style.display = "none")} />}
          <div className="space-y-2 p-4">
            <h3 className="text-lg">{p.title}</h3>
            <p><b className="text-wine">{p.price || "Ask for price"}</b> <span className="text-xs text-black/40">checked {new Date(p.checked_at).toLocaleDateString("en-GB")}</span></p>
            <div className="flex flex-wrap gap-2">
              <button className="ghost" onClick={() => run(db.from("products").update({ saved: !p.saved }).eq("id", p.id))}>{p.saved ? "♥ Saved" : "♡ Save"}</button>
              {partner && <button className="ghost" onClick={() => send(p)}>Send to {partner.name}</button>}
              <a className="ghost" href={p.url} target="_blank" rel="noreferrer">Open shop</a>
              <button className="px-2 text-sm text-black/40" onClick={() => run(db.from("products").delete().eq("id", p.id))}>Remove</button>
            </div>
          </div>
        </article>
      ))}
      {!shown.length && <p className="card text-sm text-black/50">Ask for clothes, furniture, decor or anything else you need. Results appear here as posts.</p>}
    </div>
  );
}
