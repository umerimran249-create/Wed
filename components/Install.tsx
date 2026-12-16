"use client";
import { useEffect, useState } from "react";

type Prompt = Event & { prompt: () => void };

export default function Install() {
  const [mode, setMode] = useState<"ios" | "android" | null>(null);
  const [prompt, setPrompt] = useState<Prompt>();
  useEffect(() => {
    const standalone = matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone;
    if (standalone) return;
    if (/iphone|ipad|ipod/i.test(navigator.userAgent)) setMode("ios");
    else if (/android/i.test(navigator.userAgent)) setMode("android");
    const h = (e: globalThis.Event) => { e.preventDefault(); setPrompt(e as Prompt); setMode("android"); };
    addEventListener("beforeinstallprompt", h);
    return () => removeEventListener("beforeinstallprompt", h);
  }, []);
  if (!mode) return null;
  return (
    <div className="card m-3 border-l-4 border-gold text-sm">
      <div className="flex justify-between"><b>Install the app</b><button onClick={() => setMode(null)} aria-label="Close">✕</button></div>
      {mode === "ios" ? <ol className="mt-1 list-decimal pl-5"><li>Tap the Share button in your browser.</li><li>Tap “Add to Home Screen”, then Add.</li><li>Open Shaadi from the new icon and turn on alerts.</li></ol>
        : prompt ? <button className="btn mt-2" onClick={() => prompt.prompt()}>Install</button>
        : <p className="mt-1">Open the Chrome menu (⋮) and tap “Install app” or “Add to Home screen”.</p>}
    </div>
  );
}
