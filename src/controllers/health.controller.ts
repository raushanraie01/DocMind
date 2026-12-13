import type { Request, Response } from "express";
import { sql } from "drizzle-orm";
import { db } from "../config/db.js";

export async function getHealth(_request: Request, response: Response): Promise<void> {
  try {
    await db.execute(sql`select 1`);
    response.status(200).json({
      success: true,
      message: "DocuMind API is running",
    });
  } catch (error) {
    console.error("Database health check failed:", error);
    response.status(503).json({
      success: false,
      message: "Database is unavailable",
    });
  }
}
