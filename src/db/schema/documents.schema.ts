import { pgTable, uuid, varchar, text, timestamp } from "drizzle-orm/pg-core";

export const documents = pgTable("documents", {
  id: uuid("id").defaultRandom().primaryKey(),

  name: varchar("name", { length: 255 }).notNull(),

  filePath: text("file_path").notNull(),

  status: varchar("status", { length: 50 }).default("uploaded").notNull(),

  createdAt: timestamp("created_at").defaultNow().notNull(),
});
