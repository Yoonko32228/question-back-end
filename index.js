import { env } from "cloudflare:workers";
import { httpServerHandler } from "cloudflare:node";
import express from "express";
import cors from "cors";
import { drizzle } from "drizzle-orm/d1";
import { questions, answers } from "./schema.js";
import { eq } from "drizzle-orm";

const db = drizzle(env.DB);

const app = express();
app.use(cors());
app.use(express.json());

function parseBool(value) {
  if (value === "true") return true;
  if (value === "false") return false;
  return undefined;
}

function parseId(value) {
  const id = Number(value);
  return Number.isInteger(id) ? id : null;
}

const NOT_FOUND = { error: "Асуулт олдсонгүй" };

app.get("/questions", async (req, res) => {
  const answered = parseBool(req.query.answered);

  const query = db.select().from(questions);
  const questionList =
    answered === undefined
      ? await query.all()
      : await query.where(eq(questions.answered, answered)).all();

  return res.status(200).json(questionList);
});

app.get("/questions/:id", async (req, res) => {
  const id = parseId(req.params.id);
  if (id === null) return res.status(404).json(NOT_FOUND);

  const question = await db
    .select()
    .from(questions)
    .where(eq(questions.id, id))
    .get();

  if (!question) return res.status(404).json(NOT_FOUND);
  return res.status(200).json(question);
});

app.get("/questions/:id/answers", async (req, res) => {
  const id = parseId(req.params.id);
  if (id === null) return res.status(404).json(NOT_FOUND);

  const question = await db
    .select()
    .from(questions)
    .where(eq(questions.id, id))
    .get();

  if (!question) return res.status(404).json(NOT_FOUND);

  const rows = await db
    .select({
      questionId: questions.id,
      question: questions.question,
      answered: questions.answered,
      answerId: answers.id,
      student: questions.student,
      author: answers.author,
      answer: answers.answer,
    })
    .from(answers)
    .innerJoin(questions, eq(answers.question_id, questions.id))
    .where(eq(answers.question_id, id))
    .all();

  return res.status(200).json(rows);
});

app.post("/questions", async (req, res) => {
  const { student, question } = req.body ?? {};

  if (!student || !question) {
    return res.status(400).json({ error: "Нэр, асуултаа бичнэ үү" });
  }

  const newQuestion = await db
    .insert(questions)
    .values({ student, question })
    .returning()
    .get();

  return res.status(201).json(newQuestion);
});

app.post("/questions/:id/answers", async (req, res) => {
  const id = parseId(req.params.id);
  if (id === null) return res.status(404).json(NOT_FOUND);
  console.log("bug");

  const question = await db
    .select()
    .from(questions)
    .where(eq(questions.id, id))
    .get();

  if (!question) return res.status(404).json(NOT_FOUND);
  console.log("bug1");

  const { author, answer } = req.body ?? {};

  if (
    typeof author !== "string" ||
    !author.trim() ||
    typeof answer !== "string" ||
    !answer.trim()
  ) {
    return res
      .status(400)
      .json({ error: "Нэр болон хариулт хоосон байж болохгүй" });
  }
  console.log("bug2");
  console.log("asdf", { id, author, answer });

  const result = await db.batch([
    db
      .insert(answers)
      .values({
        question_id: id,
        author: author.trim(),
        answer: answer.trim(),
      })
      .returning(),
    db.update(questions).set({ answered: true }).where(eq(questions.id, id)),
  ]);

  console.log("bug4");
  return res.status(201).json(result[0][0]);
});

app.put("/questions/:id/answered", async (req, res) => {
  const id = parseId(req.params.id);
  if (id === null) return res.status(404).json(NOT_FOUND);

  const question = await db
    .select()
    .from(questions)
    .where(eq(questions.id, id))
    .get();

  if (!question) return res.status(404).json(NOT_FOUND);

  const updated = await db
    .update(questions)
    .set({ answered: !question.answered })
    .where(eq(questions.id, id))
    .returning()
    .get();

  return res.status(200).json(updated);
});

app.delete("/questions/:id", async (req, res) => {
  const id = parseId(req.params.id);
  if (id === null) return res.status(404).json(NOT_FOUND);

  const question = await db
    .select()
    .from(questions)
    .where(eq(questions.id, id))
    .get();

  if (!question) return res.status(404).json(NOT_FOUND);

  const [, deletedQuestion] = await db.batch([
    db.delete(answers).where(eq(answers.question_id, id)),
    db.delete(questions).where(eq(questions.id, id)).returning().get(),
  ]);
  if (deletedQuestion.length === 0) {
    return res.status(404).json(NOT_FOUND);
  }
  return res.status(200).json(deletedQuestion.id);
});

app.listen(3000);
export default httpServerHandler({ port: 3000 });
