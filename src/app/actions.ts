"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { checkQuestion } from "@/lib/ai";
import { detectLanguage } from "@/lib/i18n";
import type { OpenCheck } from "@/lib/types";

export async function setLang(lang: "bn" | "en") {
  const c = await cookies();
  c.set("lang", lang === "en" ? "en" : "bn", { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (data.user) await supabase.from("profiles").update({ lang }).eq("id", data.user.id);
  revalidatePath("/", "layout");
}

// ---------------------------------------------------------------------------
// Ask
// ---------------------------------------------------------------------------

export type AskResult =
  | { status: "posted"; id: string }
  | { status: "closed" | "unclear"; check: OpenCheck }
  | { status: "blocked" }
  | { status: "error"; message: string };

export async function submitQuestion(input: {
  title: string;
  body: string;
  categoryId: number;
  parentAnswerId?: string | null;
  acceptUnclear?: boolean;
}): Promise<AskResult> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { status: "error", message: "login" };

  const title = input.title.trim().replace(/\s+/g, " ");
  const body = input.body.trim();
  if (title.length < 10 || title.length > 300) return { status: "error", message: "length" };
  if (body.length > 4000) return { status: "error", message: "length" };

  // Simple rate limit: at most 10 questions per user per day.
  const admin = createAdminClient();
  const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const { count } = await admin
    .from("questions")
    .select("id", { count: "exact", head: true })
    .eq("author_id", auth.user.id)
    .gte("created_at", since);
  if ((count ?? 0) >= 10) return { status: "error", message: "rate" };

  const { check, usage, error } = await checkQuestion(title, body);
  if (usage || error) {
    await admin.from("ai_jobs").insert({
      kind: "open_check",
      status: error ? "error" : "ok",
      model: usage?.model ?? null,
      input_tokens: usage?.input_tokens ?? null,
      output_tokens: usage?.output_tokens ?? null,
      error: error ?? null,
    });
  }

  if (check.flags.abusive || check.flags.spam) return { status: "blocked" };
  if (check.verdict === "closed") return { status: "closed", check };
  if (check.verdict === "unclear" && !input.acceptUnclear) return { status: "unclear", check };

  const { data, error: insErr } = await admin
    .from("questions")
    .insert({
      author_id: auth.user.id,
      category_id: input.categoryId,
      title,
      body: body || null,
      language: detectLanguage(title + " " + body),
      open_check: check,
      parent_answer_id: input.parentAnswerId || null,
    })
    .select("id")
    .single();
  if (insErr || !data) return { status: "error", message: insErr?.message ?? "insert" };

  revalidatePath("/");
  return { status: "posted", id: data.id };
}

// ---------------------------------------------------------------------------
// Answers, reactions, picks, reports
// ---------------------------------------------------------------------------

export async function postAnswer(input: { questionId: string; body: string; reasoning: string }) {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { ok: false, message: "login" };
  const body = input.body.trim();
  const reasoning = input.reasoning.trim();
  if (body.length < 1 || body.length > 8000 || reasoning.length > 4000) return { ok: false, message: "length" };

  const { error } = await supabase.from("answers").insert({
    question_id: input.questionId,
    author_id: auth.user.id,
    body,
    reasoning: reasoning || null,
  });
  if (error) return { ok: false, message: error.message };
  revalidatePath(`/q/${input.questionId}`);
  return { ok: true };
}

export async function deleteAnswer(answerId: string, questionId: string) {
  const supabase = await createClient();
  await supabase.from("answers").delete().eq("id", answerId);
  revalidatePath(`/q/${questionId}`);
}

export async function toggleReaction(answerId: string, type: "made_me_think" | "agree", on: boolean) {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { ok: false, message: "login" };
  if (on) {
    const { error } = await supabase.from("reactions").insert({ answer_id: answerId, user_id: auth.user.id, type });
    if (error && error.code !== "23505") return { ok: false, message: error.message };
  } else {
    await supabase.from("reactions").delete().eq("answer_id", answerId).eq("user_id", auth.user.id).eq("type", type);
  }
  return { ok: true };
}

export async function pickAnswer(answerId: string, questionId: string) {
  const supabase = await createClient();
  const { error } = await supabase.rpc("pick_answer", { p_answer: answerId });
  revalidatePath(`/q/${questionId}`);
  return { ok: !error, message: error?.message };
}

export async function report(targetType: "question" | "answer", targetId: string, reason: string) {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { ok: false, message: "login" };
  const r = reason.trim().slice(0, 500) || "-";
  const { error } = await supabase
    .from("reports")
    .insert({ target_type: targetType, target_id: targetId, reporter_id: auth.user.id, reason: r });
  if (error && error.code !== "23505") return { ok: false, message: error.message };
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Profile
// ---------------------------------------------------------------------------

export async function updateProfile(formData: FormData) {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/login");
  const name = String(formData.get("display_name") || "").trim().slice(0, 40);
  const lang = formData.get("lang") === "en" ? "en" : "bn";
  if (name.length >= 2) {
    await supabase.from("profiles").update({ display_name: name, lang }).eq("id", auth.user.id);
  }
  const c = await cookies();
  c.set("lang", lang, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  revalidatePath("/", "layout");
  redirect(`/u/${auth.user.id}`);
}
