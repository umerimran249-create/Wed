"use client";
import { useCallback, useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { db, type Me, type Wedding } from "@/lib/db";
import { Auth, Onboard } from "@/components/Auth";
import Install from "@/components/Install";
import Dashboard from "@/components/Dashboard";
import Plan from "@/components/Plan";
import Mood from "@/components/Mood";
import Approvals from "@/components/Approvals";
import Alerts from "@/components/Alerts";

const tabs = [["home", "⌂", "Home"], ["plan", "✓", "Plan"], ["mood", "✦", "Mood"], ["approve", "♡", "Approve"], ["alerts", "◔", "Alerts"]] as const;
export type Tab = (typeof tabs)[number][0];

export default function App() {
  const [session, setSession] = useState<Session | null>();
  const [me, setMe] = useState<Me | null>();
  const [members, setMembers] = useState<Me[]>([]);
  const [wedding, setWedding] = useState<Wedding>();
  const [tab, setTab] = useState<Tab>("home");

  useEffect(() => {
    navigator.serviceWorker?.register("/sw.js");
    db.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = db.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  const uid = session?.user.id;
  const load = useCallback(async () => {
    if (!uid) return;
    const [m, w] = await Promise.all([db.from("members").select("*"), db.from("weddings").select("*").maybeSingle()]);
    if (m.error) return;
    setMembers(m.data);
    setMe(m.data.find((x) => x.user_id === uid) ?? null);
    if (w.data) setWedding(w.data);
  }, [uid]);
  useEffect(() => { load(); }, [load, tab]);

  if (session === undefined) return null;
  if (!session) return (<><Install /><Auth /></>);
  if (me === undefined) return <p className="p-10 text-center">Loading…</p>;
  if (!me || !wedding) return <Onboard done={load} />;

  const partner = members.find((m) => m.user_id !== me.user_id);
  const props = { me, wedding, partner, reload: load };
  return (
    <main className="mx-auto max-w-xl px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-28">
      <Install />
      {tab === "home" && <Dashboard {...props} go={setTab} />}
      {tab === "plan" && <Plan {...props} />}
      {tab === "mood" && <Mood {...props} />}
      {tab === "approve" && <Approvals {...props} />}
      {tab === "alerts" && <Alerts {...props} />}
      <nav className="fixed inset-x-0 bottom-0 border-t border-black/10 bg-white pb-[env(safe-area-inset-bottom)]">
        <div className="mx-auto flex max-w-xl">
          {tabs.map(([id, icon, label]) => (
            <button key={id} onClick={() => setTab(id)} className={`flex-1 py-2 text-xs ${tab === id ? "text-wine font-semibold" : "text-black/50"}`}>
              <span className="block text-xl leading-6">{icon}</span>{label}
            </button>
          ))}
        </div>
      </nav>
    </main>
  );
}
