import type { PoolConfig } from "pg";
export const SCHEMA: string;
export function databaseUrl(): string;
export function pgConfig(address?: string): PoolConfig;
export function appSecret(name: string): string;
