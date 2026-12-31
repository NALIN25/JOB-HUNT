import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import { Hunt } from "@/components/hunt";

export const metadata: Metadata = { title: "Find jobs", robots: { index: false } };
export default async function Page() {
  if (!(await getUser())) redirect("/login");
  return <Hunt />;
}
