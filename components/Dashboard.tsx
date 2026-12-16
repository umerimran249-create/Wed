"use client";
import { useEffect, useState } from "react";
import { db, rs, today, check, type Task } from "@/lib/db";
import type { Props } from "./types";
import type { Tab } from "@/app/page";

export default function Dashboard({ me, wedding, partner, reload, go }: Props & { go: (t: Tab) => void }) {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [waiting, setWaiting] = useState(0);
  useEffect(() => {
    db.from("tasks").select("*").order("due").then(({ data }) => setTasks(data ?? []));
    db.from("approvals").select("id", { count: "exact", head: true }).eq("status", "pending").neq("from_user", me.user_id)
      .then(({ count }) => setWaiting(count ?? 0));
  }, [me.user_id]);

  const days = Math.round((Date.parse(wedding.wedding_date) - Date.parse(today())) / 86400000);
  const done = tasks.filter((t) => t.done).length;
  const open = tasks.filter((t) => !t.done);
  const overdue = open.filter((t) => t.due && t.due < today());
  const spent = tasks.reduce((s, t) => s + Number(t.cost), 0);
  const pct = tasks.length ? Math.round((done / tasks.length) * 100) : 0;

  async function edit(column: "wedding_date" | "budget", label: string) {
    const v = prompt(label, String(wedding[column]));
    if (v === null || v === "") return;
    const r = check(await db.from("weddings").update({ [column]: v }).eq("id", wedding.id));
    if (!r.error) reload();
  }

  return (
    <div className="space-y-3">
      <div className="rounded-3xl bg-wine p-6 text-center text-white">
        <p className="text-sm opacity-80">{me.name}{partner ? ` & ${partner.name}` : ""}</p>
        <h1 className="my-1 text-6xl">{Math.abs(days)}</h1>
        <p>{days >= 0 ? "days to go" : "days married"}</p>
        <button className="mt-2 text-sm underline opacity-80" onClick={() => edit("wedding_date", "Wedding date (YYYY-MM-DD)")}>{new Date(wedding.wedding_date + "T00:00").toDateString()}</button>
      </div>
      {!partner && <div className="card">Invite your partner with code <b className="tracking-widest select-all">{wedding.invite_code}</b></div>}
      <div className="card">
        <div className="flex justify-between text-sm"><b>Progress</b><span>{done} of {tasks.length} done</span></div>
        <div className="mt-2 h-2 rounded bg-black/10"><div className="h-2 rounded bg-gold" style={{ width: pct + "%" }} /></div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <button className="card text-left" onClick={() => go("plan")}><h2 className={`text-3xl ${overdue.length ? "text-red-700" : ""}`}>{overdue.length}</h2>overdue</button>
        <button className="card text-left" onClick={() => go("approve")}><h2 className="text-3xl">{waiting}</h2>waiting for you</button>
      </div>
      <button className="card block w-full text-left" onClick={() => edit("budget", "Total budget (Rs)")}>
        <b>Budget</b>
        <p className={wedding.budget && spent > wedding.budget ? "text-red-700" : ""}>{rs(spent)} planned of {wedding.budget ? rs(wedding.budget) : "— tap to set"}</p>
      </button>
      <div className="card">
        <b>Next up</b>
        {open.filter((t) => t.due).slice(0, 5).map((t) => (
          <p key={t.id} className="flex justify-between gap-2 border-t border-black/5 py-2 text-sm"><span>{t.title}</span><span className={t.due! < today() ? "text-red-700" : "text-black/50"}>{t.due}</span></p>
        ))}
        {!open.some((t) => t.due) && <p className="text-sm text-black/50">Add tasks with due dates in Plan.</p>}
      </div>
      <button className="text-sm text-black/50" onClick={() => db.auth.signOut()}>Sign out</button>
    </div>
  );
}
