import { eq } from "drizzle-orm";
import { db } from "../config/db.js";
import { documentChunks } from "../db/schema/document-chunks.schema.js";
import { documents } from "../db/schema/documents.schema.js";
import { chunkText } from "./chunk.service.js";
import { EMBEDDING_DIMENSIONS, generateEmbeddings } from "./embedding.service.js";
import { extractPdfText } from "./pdf.service.js";

export type DocumentProcessingErrorCode =
  | "INVALID_DOCUMENT_ID"
  | "DOCUMENT_NOT_FOUND"
  | "PDF_EXTRACTION_FAILED"
  | "NO_CHUNKS_GENERATED"
  | "EMBEDDING_FAILED"
  | "INVALID_EMBEDDING"
  | "DATABASE_FAILED";

export class DocumentProcessingError extends Error {
  constructor(
    public readonly code: DocumentProcessingErrorCode,
    message: string,
    options?: ErrorOptions,
  ) {
    super(message, options);
    this.name = "DocumentProcessingError";
  }
}

export interface DocumentProcessingResult {
  documentId: string;
  totalPages: number;
  chunksStored: number;
  status: "processed";
}

/** Extract, chunk, embed, and transactionally replace a document's stored chunks. */
export async function processDocument(documentId: string): Promise<DocumentProcessingResult> {
  if (documentId.trim().length === 0) {
    throw new DocumentProcessingError("INVALID_DOCUMENT_ID", "A document ID is required.");
  }

  let document: { id: string; filePath: string } | undefined;
  try {
    [document] = await db
      .select({ id: documents.id, filePath: documents.filePath })
      .from(documents)
      .where(eq(documents.id, documentId))
      .limit(1);
  } catch (error) {
    throw new DocumentProcessingError("DATABASE_FAILED", "Failed to load the document.", { cause: error });
  }

  if (!document) {
    throw new DocumentProcessingError("DOCUMENT_NOT_FOUND", `Document '${documentId}' was not found.`);
  }

  let extractedText: Awaited<ReturnType<typeof extractPdfText>>;
  try {
    extractedText = await extractPdfText(document.filePath);
  } catch (error) {
    throw new DocumentProcessingError(
      "PDF_EXTRACTION_FAILED",
      "Could not extract text from the document PDF.",
      { cause: error },
    );
  }

  const chunks = chunkText(extractedText.text);
  if (chunks.length === 0) {
    throw new DocumentProcessingError("NO_CHUNKS_GENERATED", "The document produced no text chunks.");
  }

  let embeddings: number[][];
  try {
    // Send all chunk texts through the existing batch API function in one request.
    embeddings = await generateEmbeddings(chunks.map((chunk) => chunk.content));
  } catch (error) {
    throw new DocumentProcessingError("EMBEDDING_FAILED", "Could not generate embeddings for the document.", {
      cause: error,
    });
  }

  if (embeddings.length !== chunks.length || embeddings.some((embedding) =>
    embedding.length !== EMBEDDING_DIMENSIONS || !embedding.every(Number.isFinite))) {
    throw new DocumentProcessingError(
      "INVALID_EMBEDDING",
      `Each chunk must have a finite ${EMBEDDING_DIMENSIONS}-dimension embedding.`,
    );
  }

  try {
    await db.transaction(async (transaction) => {
      // Lock the parent row so concurrent reprocessing of this document is serialized.
      const [lockedDocument] = await transaction
        .select({ id: documents.id })
        .from(documents)
        .where(eq(documents.id, documentId))
        .for("update");

      if (!lockedDocument) {
        throw new DocumentProcessingError("DOCUMENT_NOT_FOUND", `Document '${documentId}' was not found.`);
      }

      // Replace previous chunks inside the same transaction; a failed insert leaves them intact.
      await transaction.delete(documentChunks).where(eq(documentChunks.documentId, documentId));
      await transaction.insert(documentChunks).values(chunks.map((chunk, index) => ({
        documentId,
        content: chunk.content,
        // Drizzle's pgvector column accepts number[] directly and serializes it as a vector literal.
        embedding: embeddings[index]!,
        chunkIndex: chunk.chunkIndex,
      })));
      await transaction
        .update(documents)
        .set({ status: "processed" })
        .where(eq(documents.id, documentId));
    });
  } catch (error) {
    if (error instanceof DocumentProcessingError) throw error;
    throw new DocumentProcessingError(
      "DATABASE_FAILED",
      "Failed to store document chunks and update the document status.",
      { cause: error },
    );
  }

  return {
    documentId,
    totalPages: extractedText.totalPages,
    chunksStored: chunks.length,
    status: "processed",
  };
}
