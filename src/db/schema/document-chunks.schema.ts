import { pgTable, uuid, text, integer, timestamp } from "drizzle-orm/pg-core";

import { vector } from "drizzle-orm/pg-core";
import { documents } from "./documents.schema.ts";

export const documentChunks = pgTable("document_chunks", {
  id: uuid("id").defaultRandom().primaryKey(),

  documentId: uuid("document_id")
    .references(() => documents.id, { onDelete: "cascade" })
    .notNull(),

  content: text("content").notNull(),

  embedding: vector("embedding", { dimensions: 1536 }),

  chunkIndex: integer("chunk_index").notNull(),

  createdAt: timestamp("created_at").defaultNow().notNull(),
});
