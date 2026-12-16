"use client";
import { useCallback, useEffect, useState } from "react";
import { db, rs, today, check, type Task, type Event } from "@/lib/db";
import type { Props } from "./types";

export default function Plan({ me }: Props) {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [events, setEvents] = useState<Event[]>([]);
  const [editing, setEditing] = useState<Partial<Task> | null>(null);
  const load = useCallback(async () => {
    const [t, e] = await Promise.all([db.from("tasks").select("*").order("done").order("due"), db.from("events").select("*").order("date")]);
    setTasks(t.data ?? []); setEvents(e.data ?? []);
  }, []);
  useEffect(() => { load(); }, [load]);
  const run = async (q: PromiseLike<{ error: { message: string } | null }>) => { check(await q); load(); };

  async function save(ev: React.FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    const f = new FormData(ev.currentTarget);
    const row = {
      title: String(f.get("title")), owner: String(f.get("owner")), event_id: f.get("event_id") || null,
      due: f.get("due") || null, cost: Number(f.get("cost") || 0), private: f.get("private") === "on",
    };
    const r = check(editing!.id ? await db.from("tasks").update(row).eq("id", editing!.id) : await db.from("tasks").insert(row));
    if (!r.error) { setEditing(null); load(); }
  }
  function eventForm(e?: Event) {
    const name = prompt("Event name", e?.name ?? "");
    if (!name) return;
    const date = prompt("Date (YYYY-MM-DD)", e?.date ?? "") || null;
    run(e ? db.from("events").update({ name, date }).eq("id", e.id) : db.from("events").insert({ name, date }));
  }

  const groups = [...events, { id: "", name: "Other", date: null }];
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl text-wine">Plan</h1>
        <div className="flex gap-2"><button className="ghost" onClick={() => eventForm()}>+ Event</button><button className="btn" onClick={() => setEditing({ owner: me.role })}>+ Task</button></div>
      </div>
      {groups.map((e) => {
        const list = tasks.filter((t) => (t.event_id ?? "") === e.id);
        if (!e.id && !list.length) return null;
        return (
          <section key={e.id} className="card">
            <div className="flex items-baseline justify-between">
              <h2 className="text-xl">{e.name} <span className="font-sans text-xs text-black/40">{e.date}</span></h2>
              {e.id && <span className="text-sm text-black/40">
                <button onClick={() => eventForm(e)}>Edit</button>{" · "}
                <button onClick={() => confirm(`Remove ${e.name}? Its tasks move to Other.`) && run(db.from("events").delete().eq("id", e.id))}>Remove</button>
              </span>}
            </div>
            {list.map((t) => (
              <div key={t.id} className="flex items-start gap-3 border-t border-black/5 py-2">
                <input type="checkbox" className="mt-1 size-5 accent-wine" checked={t.done} onChange={() => run(db.from("tasks").update({ done: !t.done }).eq("id", t.id))} />
                <button className="flex-1 text-left" onClick={() => setEditing(t)}>
                  <span className={t.done ? "line-through opacity-50" : ""}>{t.title}</span>
                  <span className="block text-xs text-black/50">
                    {t.owner}{t.private ? " · private" : ""}{t.due && <span className={!t.done && t.due < today() ? "text-red-700" : ""}> · {t.due}</span>}{Number(t.cost) > 0 && ` · ${rs(t.cost)}`}
                  </span>
                </button>
                <button aria-label="Remove task" className="text-black/30" onClick={() => confirm("Remove this task?") && run(db.from("tasks").delete().eq("id", t.id))}>✕</button>
              </div>
            ))}
            {!list.length && <p className="text-sm text-black/40">No tasks yet.</p>}
          </section>
        );
      })}
      {editing && (
        <div className="fixed inset-0 z-10 flex items-end bg-black/40" onClick={() => setEditing(null)}>
          <form onSubmit={save} onClick={(e) => e.stopPropagation()} className="mx-auto max-h-full w-full max-w-xl space-y-3 overflow-auto rounded-t-3xl bg-ivory p-5">
            <input className="field" name="title" placeholder="What needs doing?" defaultValue={editing.title} required />
            <div className="grid grid-cols-2 gap-3">
              <select className="field" name="owner" defaultValue={editing.owner}><option value="bride">Bride</option><option value="groom">Groom</option><option value="both">Both</option></select>
              <select className="field" name="event_id" defaultValue={editing.event_id ?? ""}><option value="">Other</option>{events.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}</select>
              <label className="text-xs">Due date<input className="field" type="date" name="due" defaultValue={editing.due ?? ""} /></label>
              <label className="text-xs">Cost (Rs)<input className="field" type="number" min="0" name="cost" defaultValue={editing.cost || ""} /></label>
            </div>
            {(!editing.id || editing.created_by === me.user_id) && <label className="flex gap-2 text-sm"><input type="checkbox" name="private" defaultChecked={editing.private} />Private (only I can see it)</label>}
            <button className="btn w-full">Save</button>
          </form>
        </div>
      )}
    </div>
  );
}
