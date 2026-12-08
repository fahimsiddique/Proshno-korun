import Link from "next/link";
import { notFound } from "next/navigation";
import { after } from "next/server";
import { CornerDownRight } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getSession } from "@/lib/session";
import { catName, getDict } from "@/lib/i18n";
import { aiCountdown, aiProgress, initials, num, timeAgo } from "@/lib/format";
import type { Answer, Question } from "@/lib/types";
import { answerQuestionIfDue } from "@/lib/ai-job";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { AnswerForm } from "./answer-form";
import { AnswerCard } from "./answer-card";
import { AiCard } from "./ai-card";
import { ReportButton } from "./report-button";
import { cn } from "@/lib/utils";

const Q_SELECT =
  "id, author_id, category_id, title, body, language, status, parent_answer_id, ai_due_at, ai_answered_at, answer_count, think_count, created_at, author:profiles(id, display_name), category:categories(slug, name_bn, name_en)";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data } = await supabase.from("questions").select("title, body").eq("id", id).maybeSingle();
  return data ? { title: data.title, description: data.body?.slice(0, 160) ?? undefined } : {};
}

export default async function QuestionPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ sort?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { lang, t } = await getDict();
  const { user } = await getSession();
  const supabase = await createClient();

  const { data: qData } = await supabase.from("questions").select(Q_SELECT).eq("id", id).maybeSingle();
  if (!qData) notFound();
  const q = qData as unknown as Question;

  const sort = sp.sort === "new" ? "new" : "think";
  let aq = supabase
    .from("answers")
    .select("*, author:profiles(id, display_name, chinta_score)")
    .eq("question_id", id)
    .eq("is_ai", false);
  aq =
    sort === "new"
      ? aq.order("created_at", { ascending: false })
      : aq.order("is_asker_pick", { ascending: false }).order("made_me_think_count", { ascending: false }).order("created_at");
  const { data: aData } = await aq;
  const answers = (aData ?? []) as unknown as Answer[];

  const { data: aiData } = await supabase.from("answers").select("*").eq("question_id", id).eq("is_ai", true).maybeSingle();
  const ai = aiData as Answer | null;

  // If the AI is due but hasn't answered (no scheduler running yet), generate it after this response.
  if (!ai && new Date(q.ai_due_at).getTime() <= Date.now()) {
    after(() => answerQuestionIfDue(q.id).catch(() => {}));
  }

  let myReactions: { answer_id: string; type: string }[] = [];
  if (user && answers.length) {
    const { data } = await supabase
      .from("reactions")
      .select("answer_id, type")
      .eq("user_id", user.id)
      .in("answer_id", answers.map((a) => a.id));
    myReactions = data ?? [];
  }
  const iAnswered = Boolean(user && answers.some((a) => a.author_id === user.id));
  const isAsker = user?.id === q.author_id;

  let parentQuestion: { id: string; title: string } | null = null;
  if (q.parent_answer_id) {
    const { data } = await supabase
      .from("answers")
      .select("question:questions!answers_question_id_fkey(id, title)")
      .eq("id", q.parent_answer_id)
      .maybeSingle();
    parentQuestion = (data?.question as unknown as { id: string; title: string } | null) ?? null;
  }

  const { data: related } = await supabase
    .from("questions")
    .select("id, title, answer_count, ai_answered_at, ai_due_at")
    .eq("status", "live")
    .eq("category_id", q.category_id)
    .neq("id", q.id)
    .order("created_at", { ascending: false })
    .limit(4);

  const sortTabs = [
    { key: "think", label: t.sortThink },
    { key: "new", label: t.feedNew },
  ];

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
      <nav aria-label="Breadcrumb" className="mb-4 flex flex-wrap gap-2 text-[13px] text-muted-foreground">
        <Link href="/">{t.home}</Link>
        <span>/</span>
        {q.category && <Link href={`/?cat=${q.category.slug}`}>{catName(q.category, lang)}</Link>}
      </nav>

      <div className="flex flex-wrap items-start gap-6">
        <main className="flex min-w-0 flex-[999_1_520px] flex-col gap-4">
          <Card className="gap-0 p-6">
            <div className="mb-3.5 flex flex-wrap items-center gap-2">
              {q.category && <Badge variant="secondary">{catName(q.category, lang)}</Badge>}
              {parentQuestion && (
                <Badge variant="outline" className="border-emerald-200 text-emerald-700">
                  <CornerDownRight className="size-3" /> {t.spinOffFrom}
                </Badge>
              )}
            </div>
            <h1 className="mb-3 text-2xl leading-snug font-bold tracking-tight sm:text-[26px]">{q.title}</h1>
            {q.body && <p className="mb-4 text-[15px] leading-7 whitespace-pre-line text-zinc-700">{q.body}</p>}
            <div className="flex flex-wrap items-center gap-3 border-t pt-3.5">
              <Avatar className="size-7 border">
                <AvatarFallback className="text-xs font-semibold">{initials(q.author?.display_name ?? "?")}</AvatarFallback>
              </Avatar>
              <span className="text-[13px] text-muted-foreground">
                <Link href={`/u/${q.author_id}`} className="font-semibold text-foreground">
                  {q.author?.display_name}
                </Link>{" "}
                · {timeAgo(q.created_at, lang)}
                {parentQuestion && (
                  <>
                    {" · "}
                    <Link href={`/q/${parentQuestion.id}`} className="underline">
                      {t.followUpOf} {parentQuestion.title}
                    </Link>
                  </>
                )}
              </span>
              {user && !isAsker && (
                <ReportButton targetType="question" targetId={q.id} t={t} className="ml-auto" />
              )}
            </div>
          </Card>

          <AnswerForm
            questionId={q.id}
            loggedIn={Boolean(user)}
            alreadyAnswered={iAnswered}
            aiJoined={Boolean(ai)}
            lang={lang}
            t={t}
          />

          <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-semibold">
              {num(answers.length, lang)} {t.answers}
            </h2>
            <div role="tablist" className="inline-flex gap-0.5 rounded-lg bg-muted p-1">
              {sortTabs.map((s) => (
                <Link
                  key={s.key}
                  role="tab"
                  aria-selected={sort === s.key}
                  href={s.key === "think" ? `/q/${q.id}` : `/q/${q.id}?sort=new`}
                  scroll={false}
                  className={cn(
                    "flex h-8 items-center rounded-md px-3 text-[13px] font-medium",
                    sort === s.key ? "bg-background shadow-sm" : "text-muted-foreground",
                  )}
                >
                  {s.label}
                </Link>
              ))}
            </div>
          </div>

          {answers.length === 0 && (
            <Card className="p-8 text-center text-muted-foreground">{t.noAnswersYet}</Card>
          )}
          {answers.map((a) => (
            <AnswerCard
              key={a.id}
              answer={a}
              lang={lang}
              t={t}
              isMine={user?.id === a.author_id}
              loggedIn={Boolean(user)}
              canPick={isAsker && a.author_id !== q.author_id}
              reacted={{
                think: myReactions.some((r) => r.answer_id === a.id && r.type === "made_me_think"),
                agree: myReactions.some((r) => r.answer_id === a.id && r.type === "agree"),
              }}
            />
          ))}
        </main>

        <aside className="flex w-full flex-col gap-4 lg:w-[340px]">
          <AiCard
            t={t}
            lang={lang}
            joined={Boolean(ai)}
            unlocked={iAnswered || isAsker}
            countdown={aiCountdown(q.ai_due_at, lang)}
            progress={aiProgress(q.created_at, q.ai_due_at)}
            progressLabel={num(aiProgress(q.created_at, q.ai_due_at), lang) + "%"}
            busyNote={q.answer_count >= 3 ? t.aiSooner : t.aiFullDay}
            ai={ai ? { body: ai.body, note: ai.reasoning, followUps: ai.follow_ups ?? [], id: ai.id } : null}
            categorySlug={q.category?.slug ?? ""}
          />

          {related && related.length > 0 && (
            <Card className="gap-3">
              <CardHeader>
                <CardTitle className="text-[15px]">{t.related}</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-3 text-sm leading-normal">
                {related.map((r) => (
                  <Link key={r.id} href={`/q/${r.id}`} className="hover:underline">
                    {r.title}
                    <div className="mt-0.5 text-xs text-muted-foreground">
                      {num(r.answer_count, lang)} {t.answers} · {r.ai_answered_at ? t.aiJoined : aiCountdown(r.ai_due_at, lang)}
                    </div>
                  </Link>
                ))}
              </CardContent>
            </Card>
          )}
        </aside>
      </div>
    </div>
  );
}
