import { drizzle } from "drizzle-orm/node-postgres";
import { sql } from "drizzle-orm";
import { Pool } from "pg";
import { env } from "./env.js";

export const pool = new Pool({ connectionString: env.databaseUrl });
export const db = drizzle(pool);

/** Verify that PostgreSQL is reachable through the Drizzle connection. */
export async function connectDatabase(): Promise<void> {
  await db.execute(sql`select 1`);
  console.info("Connected to PostgreSQL through Drizzle.");
}
