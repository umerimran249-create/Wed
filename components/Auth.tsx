"use client";
import { useState } from "react";
import { db, check } from "@/lib/db";

export function Auth() {
  const [signup, setSignup] = useState(false);
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget)) as { email: string; password: string };
    setBusy(true);
    const r = check(signup ? await db.auth.signUp(f) : await db.auth.signInWithPassword(f));
    setBusy(false);
    if (signup && !r.error && !r.data.session) alert("Check your email to confirm, then sign in.");
  }
  return (
    <main className="mx-auto max-w-sm px-6 py-14">
      <h1 className="text-4xl text-wine">Shaadi Planner</h1>
      <p className="mt-2 mb-8 text-black/60">Plan the big day together.</p>
      <form onSubmit={submit} className="space-y-3">
        <input className="field" name="email" type="email" placeholder="Email" required autoComplete="email" />
        <input className="field" name="password" type="password" placeholder="Password (6+ characters)" minLength={6} required />
        <button className="btn w-full" disabled={busy}>{signup ? "Create account" : "Sign in"}</button>
      </form>
      <button className="mt-4 text-sm text-wine underline" onClick={() => setSignup(!signup)}>
        {signup ? "I already have an account" : "New here? Create an account"}
      </button>
    </main>
  );
}

export function Onboard({ done }: { done: () => void }) {
  const [join, setJoin] = useState(false);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    const r = check(join
      ? await db.rpc("join_wedding", { p_code: f.code, p_name: f.name })
      : await db.rpc("create_wedding", { p_date: f.date, p_role: f.role, p_name: f.name, p_city: f.city }));
    if (!r.error) done();
  }
  return (
    <main className="mx-auto max-w-sm px-6 py-10">
      <h1 className="mb-4 text-3xl text-wine">{join ? "Join your partner" : "Start your wedding"}</h1>
      <form onSubmit={submit} className="space-y-3">
        <input className="field" name="name" placeholder="Your name" required />
        {join ? <input className="field uppercase" name="code" placeholder="Invite code" required /> : <>
          <select className="field" name="role"><option value="bride">I am the bride</option><option value="groom">I am the groom</option></select>
          <label className="block text-sm">Wedding date<input className="field" name="date" type="date" required /></label>
          <input className="field" name="city" placeholder="City" defaultValue="Rawalpindi" required />
        </>}
        <button className="btn w-full">{join ? "Join" : "Create"}</button>
      </form>
      <button className="mt-4 text-sm text-wine underline" onClick={() => setJoin(!join)}>{join ? "Start a new wedding instead" : "I have an invite code"}</button>
      <button className="mt-4 block text-sm text-black/50" onClick={() => db.auth.signOut()}>Sign out</button>
    </main>
  );
}
