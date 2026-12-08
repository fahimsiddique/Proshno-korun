import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getSession } from "@/lib/session";
import { getDict } from "@/lib/i18n";
import { initials, num, timeAgo } from "@/lib/format";
import type { Profile, Question } from "@/lib/types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { QuestionCard } from "@/components/question-card";

export default async function ProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { lang, t } = await getDict();
  const { user } = await getSession();
  const supabase = await createClient();
  const { data } = await supabase.from("profiles").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();
  const p = data as Profile;

  const [{ data: qs }, { count: answerCount }, { data: answers }] = await Promise.all([
    supabase
      .from("questions")
      .select("*, author:profiles(id, display_name), category:categories(slug, name_bn, name_en)")
      .eq("author_id", id)
      .eq("status", "live")
      .order("created_at", { ascending: false })
      .limit(20),
    supabase.from("answers").select("id", { count: "exact", head: true }).eq("author_id", id),
    supabase
      .from("answers")
      .select("id, body, made_me_think_count, created_at, question:questions!answers_question_id_fkey(id, title)")
      .eq("author_id", id)
      .order("made_me_think_count", { ascending: false })
      .limit(5),
  ]);
  const questions = (qs ?? []) as unknown as Question[];

  const stats = [
    { label: t.chintaScore, value: num(p.chinta_score, lang), accent: true },
    { label: t.questionsAsked, value: num(questions.length, lang) },
    { label: t.answersGiven, value: num(answerCount ?? 0, lang) },
  ];

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6 px-4 py-8 sm:px-6">
      <Card className="flex-row flex-wrap items-center gap-5 p-6">
        <Avatar className="size-16 border">
          <AvatarFallback className="text-xl font-semibold">{initials(p.display_name)}</AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-bold tracking-tight">{p.display_name}</h1>
          <p className="text-sm text-muted-foreground">
            {t.memberSince} {new Date(p.created_at).toLocaleDateString(lang === "bn" ? "bn-BD" : "en-GB", { year: "numeric", month: "long" })}
          </p>
        </div>
        {user?.id === p.id && (
          <Button asChild variant="outline">
            <Link href="/settings">{t.settings}</Link>
          </Button>
        )}
        <div className="grid w-full grid-cols-3 gap-3">
          {stats.map((s) => (
            <div key={s.label} className="rounded-lg border p-3 text-center">
              <div className={s.accent ? "text-2xl font-bold text-amber-700" : "text-2xl font-bold"}>{s.value}</div>
              <div className="text-xs text-muted-foreground">{s.label}</div>
            </div>
          ))}
        </div>
      </Card>

      {answers && answers.length > 0 && (
        <Card className="gap-3">
          <CardHeader>
            <CardTitle className="text-base">{t.bestAnswers}</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col divide-y">
            {answers.map((a) => {
              const q = a.question as unknown as { id: string; title: string } | null;
              return (
                <Link key={a.id} href={q ? `/q/${q.id}` : "#"} className="py-3 first:pt-0 last:pb-0">
                  <div className="text-sm font-semibold">{q?.title}</div>
                  <p className="line-clamp-2 text-sm text-muted-foreground">{a.body}</p>
                  <div className="mt-1 text-xs text-amber-700">
                    {num(a.made_me_think_count, lang)} {t.madeMeThink} · {timeAgo(a.created_at, lang)}
                  </div>
                </Link>
              );
            })}
          </CardContent>
        </Card>
      )}

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">{t.questionsAsked}</h2>
        {questions.length ? (
          questions.map((q) => <QuestionCard key={q.id} q={q} lang={lang} t={t} />)
        ) : (
          <p className="text-sm text-muted-foreground">—</p>
        )}
      </section>
    </div>
  );
}
