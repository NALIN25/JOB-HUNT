import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "@fontsource-variable/schibsted-grotesk";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Hunt Agent", template: "%s · Hunt Agent" },
  description: "Add your resume, see the jobs that fit you and apply in a few taps.",
};
export const viewport: Viewport = { themeColor: "#1b3fd8" };
export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
