import "./globals.css";
import type { Metadata, Viewport } from "next";

export const metadata: Metadata = { title: "Shaadi Planner", icons: { apple: "/icon-192.png" }, appleWebApp: { capable: true, title: "Shaadi" } };
export const viewport: Viewport = { themeColor: "#6d1a36", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (<html lang="en"><body>{children}</body></html>);
}
