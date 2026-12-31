import pg from "pg";
import { pgConfig } from "./pg-config.mjs";

pg.types.setTypeParser(1082, v => v); // keep dates as YYYY-MM-DD text
const g = globalThis as unknown as { huntPool?: pg.Pool };
export const pool = (g.huntPool ??= new pg.Pool({ ...pgConfig(), max: 5 }));

export async function q<T = Record<string, unknown>>(sql: string, args: unknown[] = []): Promise<T[]> {
  return (await pool.query(sql, args)).rows as T[];
}
/** Notes what a person did, for the Admin page. Never stops the work itself. */
export const note = (user: string, kind: string, detail = "") => q("insert into hunt.event(user_id, kind, detail) values($1,$2,$3)", [user, kind, detail.slice(0, 200)]).then(() => {}, e => console.error("note", (e as Error).message));
export const one = async <T = Record<string, unknown>>(sql: string, args: unknown[] = []) => (await q<T>(sql, args))[0] as T | undefined;
