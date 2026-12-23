import { sqliteTable, integer, text } from "drizzle-orm/sqlite-core";

export const questions = sqliteTable("questions", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  student: text("student").notNull(),
  question: text("question").notNull(),
  answered: integer("answered", { mode: "boolean" }).default(false).notNull(),
});
export const answers = sqliteTable("answers", {
  id: integer().primaryKey(),
  question_id: integer()
    .notNull()
    .references(() => questions.id),
  author: text().notNull(),
  answer: text().notNull(),
});
