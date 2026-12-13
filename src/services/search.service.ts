import { and, asc, cosineDistance, eq, isNotNull, sql } from "drizzle-orm";
import { db } from "../config/db.js";
import { documentChunks } from "../db/schema/document-chunks.schema.js";
import { documents } from "../db/schema/documents.schema.js";
import { generateEmbedding } from "./embedding.service.js";

export interface DocumentSearchOptions {
  documentId?: string;
  limit?: number;
}

export interface DocumentSearchResult {
  chunkId: string;
  documentId: string;
  documentName: string;
  content: string;
  chunkIndex: number;
  similarity: number;
}

/** Embed a user query and return the closest stored document chunks. */
export async function searchDocuments(
  query: string,
  options: DocumentSearchOptions = {},
): Promise<DocumentSearchResult[]> {
  const embedding = await generateEmbedding(query);
  const distance = cosineDistance(documentChunks.embedding, embedding);
  const similarity = sql<number>`1 - (${distance})`.as("similarity");
  const filters = [isNotNull(documentChunks.embedding)];

  if (options.documentId) {
    filters.push(eq(documentChunks.documentId, options.documentId));
  }

  return db
    .select({
      chunkId: documentChunks.id,
      documentId: documents.id,
      documentName: documents.name,
      content: documentChunks.content,
      chunkIndex: documentChunks.chunkIndex,
      similarity,
    })
    .from(documentChunks)
    .innerJoin(documents, eq(documentChunks.documentId, documents.id))
    .where(and(...filters))
    .orderBy(asc(distance))
    .limit(options.limit ?? 5);
}
