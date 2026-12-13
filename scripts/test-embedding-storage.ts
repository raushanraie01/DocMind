import { desc, eq, max } from "drizzle-orm";
import { db, pool } from "../src/config/db.js";
import { documentChunks } from "../src/db/schema/document-chunks.schema.js";
import { documents } from "../src/db/schema/documents.schema.js";
import { EMBEDDING_DIMENSIONS, generateEmbedding } from "../src/services/embedding.service.js";

const sampleText = "DocuMind real embedding storage verification sample.";

async function verifyEmbeddingStorage(): Promise<void> {
  const requestedDocumentId = process.env.DOCUMENT_ID?.trim();

  const [document] = requestedDocumentId
    ? await db
        .select({ id: documents.id })
        .from(documents)
        .where(eq(documents.id, requestedDocumentId))
        .limit(1)
    : await db
        .select({ id: documents.id })
        .from(documents)
        .orderBy(desc(documents.createdAt))
        .limit(1);

  if (!document) {
    throw new Error(
      requestedDocumentId
        ? `Document '${requestedDocumentId}' was not found.`
        : "No documents exist yet. Upload a PDF first or set DOCUMENT_ID.",
    );
  }

  const [lastChunk] = await db
    .select({ chunkIndex: max(documentChunks.chunkIndex) })
    .from(documentChunks)
    .where(eq(documentChunks.documentId, document.id));
  const chunkIndex = (lastChunk?.chunkIndex ?? -1) + 1;

  // This calls the Ollama-backed service; no placeholder vector is used.
  const embedding = await generateEmbedding(sampleText);
  if (embedding.length !== EMBEDDING_DIMENSIONS || !embedding.every(Number.isFinite)) {
    throw new Error(`Embedding service returned an invalid embedding; expected ${EMBEDDING_DIMENSIONS} numeric values.`);
  }

  const [inserted] = await db
    .insert(documentChunks)
    .values({
      documentId: document.id,
      content: sampleText,
      embedding,
      chunkIndex,
    })
    .returning({ id: documentChunks.id });

  if (!inserted) {
    throw new Error("Drizzle did not return the inserted document chunk.");
  }

  const [stored] = await db
    .select({
      id: documentChunks.id,
      documentId: documentChunks.documentId,
      content: documentChunks.content,
      embedding: documentChunks.embedding,
      chunkIndex: documentChunks.chunkIndex,
    })
    .from(documentChunks)
    .where(eq(documentChunks.id, inserted.id))
    .limit(1);

  if (!stored) {
    throw new Error("Could not retrieve the inserted document chunk.");
  }
  if (stored.embedding === null || stored.embedding.length !== EMBEDDING_DIMENSIONS) {
    throw new Error(
      `Stored embedding has ${stored.embedding?.length ?? 0} dimensions; expected ${EMBEDDING_DIMENSIONS}.`,
    );
  }
  if (stored.documentId !== document.id || stored.content !== sampleText || stored.chunkIndex !== chunkIndex) {
    throw new Error("The retrieved chunk does not match the inserted document, text, or chunk index.");
  }

  console.info("Embedding storage verification passed.", {
    documentId: stored.documentId,
    chunkId: stored.id,
    chunkIndex: stored.chunkIndex,
    dimensions: stored.embedding.length,
  });
}

verifyEmbeddingStorage()
  .catch((error: unknown) => {
    // Print only the error message; never include environment variables or SDK request headers.
    console.error("Embedding storage verification failed:", error instanceof Error ? error.message : "Unknown error.");
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
