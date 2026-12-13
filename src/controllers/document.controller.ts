import { unlink } from "node:fs/promises";
import type { NextFunction, Request, Response } from "express";
import { db } from "../config/db.js";
import { documents } from "../db/schema/documents.schema.js";
import { DocumentProcessingError, processDocument } from "../services/document-processing.service.js";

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

export async function processUploadedDocument(
  request: Request,
  response: Response,
  next: NextFunction,
): Promise<void> {
  const { documentId } = request.params;

  try {
    const result = await processDocument(documentId);
    response.status(200).json({
      success: true,
      message: "Document processed successfully.",
      result,
    });
  } catch (error) {
    if (error instanceof DocumentProcessingError) {
      if (error.code === "INVALID_DOCUMENT_ID") {
        response.status(400).json({ success: false, message: error.message });
        return;
      }
      if (error.code === "DOCUMENT_NOT_FOUND") {
        response.status(404).json({ success: false, message: error.message });
        return;
      }
      if (error.code === "PDF_EXTRACTION_FAILED" || error.code === "NO_CHUNKS_GENERATED") {
        response.status(422).json({ success: false, message: error.message });
        return;
      }
      if (error.code === "EMBEDDING_FAILED" || error.code === "INVALID_EMBEDDING") {
        response.status(502).json({ success: false, message: error.message });
        return;
      }
    }
    next(error);
  }
}
