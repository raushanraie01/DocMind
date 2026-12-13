import { unlink } from "node:fs/promises";
import type { NextFunction, Request, Response } from "express";
import { db } from "../config/db.js";
import { documents } from "../db/schema/documents.schema.js";

export async function uploadDocument(
  request: Request,
  response: Response,
  next: NextFunction,
): Promise<void> {
  const file = request.file;
  if (!file) {
    response.status(400).json({ success: false, message: "A PDF file is required in the 'file' field." });
    return;
  }

  try {
    const [document] = await db
      .insert(documents)
      .values({ name: file.originalname, filePath: file.path })
      .returning({
        id: documents.id,
        name: documents.name,
        filePath: documents.filePath,
        status: documents.status,
        createdAt: documents.createdAt,
      });

    if (!document) {
      throw new Error("Document insert did not return a row.");
    }

    response.status(201).json({
      success: true,
      message: "Document uploaded successfully.",
      document,
    });
  } catch (error) {
    try {
      await unlink(file.path);
    } catch (cleanupError) {
      console.error("Failed to remove uploaded file after database insertion failed:", cleanupError);
    }
    next(error);
  }
}
