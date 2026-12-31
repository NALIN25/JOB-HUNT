import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { configured, getUser, googleOn } from "@/lib/auth";
import { Login } from "@/components/login";

export const metadata: Metadata = { title: "Sign in" };
export default async function Page({ searchParams }: { searchParams: Promise<{ new?: string; error?: string }> }) {
  const s = await searchParams;
  if (!configured()) return <Login google={false} fresh={false} problem="This site is not set up yet. Its owner needs to add the database and secret settings listed in the README." closed />;
  if (await getUser()) redirect("/app");
  return <Login google={googleOn()} fresh={!!s.new} problem={s.error ? (/link/.test(s.error) ? "This email already has an account with a password. Sign in with the password." : "Google sign-in did not finish. Try again.") : ""} />;
}
