import type { Pool } from "pg";
import type { BetterAuthOptions } from "better-auth";
export function authOptions(pool: Pool): BetterAuthOptions;
