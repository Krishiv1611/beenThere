import type { Metadata, Viewport } from "next";
import "@fontsource/atkinson-hyperlegible/400.css";
import "@fontsource/atkinson-hyperlegible/700.css";
import "./globals.css";

export const metadata: Metadata = { title: "Been There: sign your question", description: "Sign your question. Someone who's been there signs back.", robots: { index: false, follow: false } };
export const viewport: Viewport = { themeColor: "#0F4C5C" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
