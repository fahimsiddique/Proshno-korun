import Link from "next/link";
import { redirect } from "next/navigation";
import { Check } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getSession } from "@/lib/session";
import { catName, getDict } from "@/lib/i18n";
import type { Category } from "@/lib/types";
import { AskForm } from "./ask-form";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export const metadata = { title: "Ask" };

export default async function AskPage({ searchParams }: { searchParams: Promise<{ from?: string; text?: string; cat?: string }> }) {
  const sp = await searchParams;
  const { user } = await getSession();
  if (!user) redirect(`/login?next=${encodeURIComponent("/ask")}`);
  const { lang, t } = await getDict();
  const supabase = await createClient();
  const { data } = await supabase.from("categories").select("*").order("sort_order");
  const cats = (data ?? []) as Category[];

  let parent: { answerId: string; questionTitle: string; categoryId: number } | null = null;
  if (sp.from) {
    const { data: a } = await supabase
      .from("answers")
      .select("id, question:questions!answers_question_id_fkey(title, category_id)")
      .eq("id", sp.from)
      .maybeSingle();
    const q = a?.question as unknown as { title: string; category_id: number } | null;
    if (a && q) parent = { answerId: a.id, questionTitle: q.title, categoryId: q.category_id };
  }
  const initialCat = cats.find((c) => c.slug === sp.cat)?.id ?? parent?.categoryId ?? cats[0]?.id;

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <nav aria-label="Breadcrumb" className="mb-3 flex gap-2 text-[13px] text-muted-foreground">
        <Link href="/">{t.home}</Link>
        <span>/</span>
        <span className="text-foreground">{t.newQuestion}</span>
      </nav>
      <h1 className="mb-1.5 text-3xl font-bold tracking-tight">{t.askTitle}</h1>
      <p className="mb-6 text-[15px] leading-relaxed text-muted-foreground">{t.askIntro}</p>

      <div className="flex flex-wrap items-start gap-6">
        <div className="min-w-0 flex-[999_1_480px]">
          <AskForm
            lang={lang}
            t={t}
            categories={cats.map((c) => ({
              id: c.id,
              name: catName(c, lang),
              example: (lang === "bn" ? c.example_bn : c.example_en) ?? "",
            }))}
            initialCategory={initialCat}
            initialTitle={sp.text?.slice(0, 300) ?? ""}
            parent={parent}
          />
        </div>
        <aside className="flex flex-[1_1_260px] flex-col gap-4">
          <Card className="gap-3">
            <CardHeader>
              <CardTitle className="text-[15px]">{t.checklistTitle}</CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="flex flex-col gap-2.5 text-sm leading-normal text-zinc-700">
                {[t.checklist1, t.checklist2, t.checklist3].map((c) => (
                  <li key={c} className="flex gap-2.5">
                    <Check className="mt-0.5 size-4 shrink-0 text-emerald-700" />
                    {c}
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
          <Card className="gap-3">
            <CardHeader>
              <CardTitle className="text-[15px]">{t.starters}</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-1.5">
              {t.starterWords.split("|").map((w) => (
                <Badge key={w} variant="outline" className="px-2.5 py-1 text-[13px]">
                  {w}
                </Badge>
              ))}
            </CardContent>
          </Card>
        </aside>
      </div>
    </div>
  );
}
