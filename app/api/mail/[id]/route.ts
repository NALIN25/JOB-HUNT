import { route } from "@/lib/api";
import { open } from "@/lib/crypto";
import { one } from "@/lib/db";
import { revoke } from "@/lib/gmail";

export const DELETE = route(async (_r, me, id) => {
  const m = await one<{ token: string }>("delete from hunt.mailbox where id=$1 and user_id=$2 returning token", [id, me.id]);
  if (m) try { await revoke(open(m.token, me.id)); } catch { /* unreadable token, nothing to revoke */ }
});
