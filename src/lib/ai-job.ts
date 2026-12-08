import "server-only";
import { createAdminClient } from "./supabase/admin";
import { generateAnswer, hasAI } from "./ai";

const MAX_ATTEMPTS = 3;

function dailyLimit() {
  const n = Number(process.env.AI_DAILY_ANSWER_LIMIT || 200);
  return Number.isFinite(n) && n > 0 ? n : 200;
}

async function underDailyCap(admin: ReturnType<typeof createAdminClient>) {
  const since = new Date();
  since.setUTCHours(0, 0, 0, 0);
  const { count } = await admin
    .from("ai_jobs")
    .select("id", { count: "exact", head: true })
    .eq("kind", "answer")
    .eq("status", "ok")
    .gte("created_at", since.toISOString());
  return (count ?? 0) < dailyLimit();
}

/**
 * Generate the AI answer for one question if it is due. Safe to call many times:
 * a question is "claimed" by bumping ai_attempts, and the database allows only
 * one AI answer per question.
 */
export async function answerQuestionIfDue(questionId: string): Promise<"done" | "skipped" | "error"> {
  if (!hasAI()) return "skipped";
  const admin = createAdminClient();

  const { data: q } = await admin
    .from("questions")
    .select("id, title, body, status, ai_due_at, ai_answered_at, ai_attempts, category:categories(name_en)")
    .eq("id", questionId)
    .single();
  if (!q || q.status !== "live" || q.ai_answered_at || q.ai_attempts >= MAX_ATTEMPTS) return "skipped";
  if (new Date(q.ai_due_at).getTime() > Date.now()) return "skipped";
  if (!(await underDailyCap(admin))) return "skipped";

  // Claim it (optimistic lock on ai_attempts).
  const { data: claimed } = await admin
    .from("questions")
    .update({ ai_attempts: q.ai_attempts + 1 })
    .eq("id", q.id)
    .eq("ai_attempts", q.ai_attempts)
    .is("ai_answered_at", null)
    .select("id");
  if (!claimed?.length) return "skipped";

  const { data: answers } = await admin
    .from("answers")
    .select("body, reasoning, made_me_think_count, author:profiles(display_name)")
    .eq("question_id", q.id)
    .eq("is_ai", false)
    .order("made_me_think_count", { ascending: false })
    .limit(15);

  const category = (q.category as unknown as { name_en: string } | null)?.name_en ?? "";
  try {
    const { answer, usage } = await generateAnswer({
      title: q.title,
      body: q.body,
      category,
      answers: (answers ?? []).map((a) => ({
        name: (a.author as unknown as { display_name: string } | null)?.display_name ?? "Someone",
        body: a.body,
        reasoning: a.reasoning,
        made_me_think: a.made_me_think_count,
      })),
    });
    const { error } = await admin.from("answers").insert({
      question_id: q.id,
      is_ai: true,
      author_id: null,
      body: answer.perspective,
      reasoning: answer.on_human_answers,
      follow_ups: answer.follow_ups,
    });
    if (error && error.code !== "23505") throw new Error(error.message); // 23505 = already answered
    await admin.from("ai_jobs").insert({
      question_id: q.id,
      kind: "answer",
      status: "ok",
      model: usage.model,
      input_tokens: usage.input_tokens,
      output_tokens: usage.output_tokens,
    });
    return "done";
  } catch (e) {
    await admin.from("ai_jobs").insert({
      question_id: q.id,
      kind: "answer",
      status: "error",
      error: (e instanceof Error ? e.message : String(e)).slice(0, 1000),
    });
    return "error";
  }
}

/** Called by the scheduled job: answers every due question, a few at a time. */
export async function runDueAnswers(limit = 5) {
  if (!hasAI()) return { processed: 0, results: [], note: "ANTHROPIC_API_KEY not set" };
  const admin = createAdminClient();
  const { data: due } = await admin
    .from("questions")
    .select("id")
    .eq("status", "live")
    .is("ai_answered_at", null)
    .lt("ai_attempts", MAX_ATTEMPTS)
    .lte("ai_due_at", new Date().toISOString())
    .order("ai_due_at", { ascending: true })
    .limit(limit);
  const results: { id: string; result: string }[] = [];
  for (const row of due ?? []) {
    results.push({ id: row.id, result: await answerQuestionIfDue(row.id) });
  }
  return { processed: results.length, results };
}
