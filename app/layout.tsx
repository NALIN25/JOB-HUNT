import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "@fontsource-variable/schibsted-grotesk";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Hunt Agent", template: "%s · Hunt Agent" },
  description: "Finds jobs that fit your resume, tailors it to each one, and sends the application from your own Gmail.",
};
export const viewport: Viewport = { themeColor: "#ffe14d" };
export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
