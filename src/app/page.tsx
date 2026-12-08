import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { catName, getDict } from "@/lib/i18n";
import { num, initials } from "@/lib/format";
import type { Category, Question } from "@/lib/types";
import { QuestionCard } from "@/components/question-card";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

type Search = { cat?: string; feed?: string; q?: string; lang?: string };

const QUESTION_SELECT =
  "id, author_id, category_id, title, body, language, status, parent_answer_id, ai_due_at, ai_answered_at, answer_count, think_count, created_at, author:profiles(id, display_name), category:categories(slug, name_bn, name_en)";

export default async function Home({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  const { lang, t } = await getDict();
  const supabase = await createClient();
  const feed = sp.feed === "new" || sp.feed === "top" ? sp.feed : "needs";

  const { data: categories } = await supabase.from("categories").select("*").order("sort_order");
  const cats = (categories ?? []) as Category[];
  const current = cats.find((c) => c.slug === sp.cat);

  let query = supabase.from("questions").select(QUESTION_SELECT).eq("status", "live").limit(30);
  if (current) query = query.eq("category_id", current.id);
  if (sp.lang === "bn" || sp.lang === "en") query = query.eq("language", sp.lang);
  if (sp.q) query = query.ilike("title", `%${sp.q.replace(/[%_,()]/g, " ").slice(0, 100)}%`);
  if (feed === "new") query = query.order("created_at", { ascending: false });
  if (feed === "needs") query = query.order("answer_count", { ascending: true }).order("created_at", { ascending: false });
  if (feed === "top")
    query = query
      .gte("created_at", new Date(Date.now() - 7 * 864e5).toISOString())
      .order("think_count", { ascending: false })
      .order("answer_count", { ascending: false });
  const { data: questions } = await query;

  const { data: thinkers } = await supabase
    .from("profiles")
    .select("id, display_name, chinta_score")
    .gt("chinta_score", 0)
    .order("chinta_score", { ascending: false })
    .limit(5);

  const { data: daily } = await supabase
    .from("questions")
    .select("id, title")
    .eq("status", "live")
    .is("ai_answered_at", null)
    .order("think_count", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  const href = (patch: Partial<Search>) => {
    const p = new URLSearchParams();
    const merged = { cat: sp.cat, feed: sp.feed, q: sp.q, lang: sp.lang, ...patch };
    for (const [k, v] of Object.entries(merged)) if (v) p.set(k, v);
    const s = p.toString();
    return s ? `/?${s}` : "/";
  };

  const feeds = [
    { key: "needs", label: t.feedNeeds },
    { key: "new", label: t.feedNew },
    { key: "top", label: t.feedTop },
  ] as const;
  const langs = [
    { key: undefined, label: t.allLanguages },
    { key: "bn", label: "বাংলা" },
    { key: "en", label: "English" },
  ] as const;

  return (
    <div className="mx-auto flex max-w-6xl flex-wrap items-start gap-6 px-4 py-6 sm:px-6">
      {/* Categories */}
      <nav aria-label={t.categories} className="flex w-full flex-wrap gap-1 md:w-52 md:flex-col md:flex-nowrap">
        <div className="hidden px-2.5 pb-2 text-xs font-medium text-muted-foreground md:block">{t.categories}</div>
        {[{ slug: undefined, label: t.allCategories }, ...cats.map((c) => ({ slug: c.slug, label: catName(c, lang) }))].map(
          (c) => {
            const active = (c.slug ?? null) === (current?.slug ?? null);
            return (
              <Link
                key={c.slug ?? "all"}
                href={href({ cat: c.slug })}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-9 items-center rounded-md px-2.5 text-sm transition-colors",
                  "max-md:border max-md:bg-card",
                  active ? "bg-muted font-semibold text-foreground" : "text-zinc-600 hover:bg-muted/60",
                )}
              >
                {c.label}
              </Link>
            );
          },
        )}
      </nav>

      {/* Feed */}
      <main className="flex min-w-0 flex-[999_1_480px] flex-col gap-4">
        {!sp.q && !current && (
          <Card className="flex-row flex-wrap items-center justify-between gap-5 p-6">
            <div className="min-w-0 flex-[1_1_320px]">
              <span className="mb-2.5 inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium text-zinc-600">
                <span className="size-1.5 rounded-full bg-amber-500" />
                {t.heroBadge}
              </span>
              <h1 className="mb-1.5 text-2xl leading-snug font-bold tracking-tight sm:text-[28px]">{t.tagline}</h1>
              <p className="text-[15px] leading-relaxed text-muted-foreground">{t.heroSub}</p>
            </div>
            <Button asChild size="lg" className="h-11">
              <Link href="/ask">{t.askOne}</Link>
            </Button>
          </Card>
        )}
        {current && (
          <div>
            <h1 className="text-2xl font-bold tracking-tight">{catName(current, lang)}</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {t.exampleFrom} {lang === "bn" ? current.example_bn : current.example_en}
            </p>
          </div>
        )}
        {sp.q && (
          <h1 className="text-xl font-semibold">
            {t.searchResults} “{sp.q}”
          </h1>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div role="tablist" aria-label="Feed" className="inline-flex flex-wrap gap-0.5 rounded-lg bg-muted p-1">
            {feeds.map((f) => (
              <Link
                key={f.key}
                role="tab"
                aria-selected={feed === f.key}
                href={href({ feed: f.key === "needs" ? undefined : f.key })}
                className={cn(
                  "flex h-8 items-center rounded-md px-3 text-sm font-medium transition-colors",
                  feed === f.key ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {f.label}
              </Link>
            ))}
          </div>
          <div className="flex gap-1 text-[13px]" aria-label={t.uiLanguage}>
            {langs.map((l) => (
              <Link
                key={l.label}
                href={href({ lang: l.key })}
                className={cn(
                  "rounded-md border px-2.5 py-1",
                  (sp.lang ?? undefined) === l.key ? "border-zinc-900 bg-zinc-900 text-white" : "bg-card text-zinc-600",
                )}
              >
                {l.label}
              </Link>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-3">
          {(questions as unknown as Question[] | null)?.length ? (
            (questions as unknown as Question[]).map((q) => <QuestionCard key={q.id} q={q} lang={lang} t={t} />)
          ) : (
            <Card className="items-center gap-3 p-10 text-center">
              <p className="text-muted-foreground">{t.noQuestions}</p>
              <Button asChild>
                <Link href="/ask">{t.ask}</Link>
              </Button>
            </Card>
          )}
        </div>
      </main>

      {/* Sidebar */}
      <aside className="flex w-full flex-col gap-4 lg:w-72">
        <Card className="gap-3">
          <CardHeader>
            <CardTitle className="text-[15px]">{t.howItWorks}</CardTitle>
          </CardHeader>
          <CardContent>
            <ol className="flex flex-col gap-3.5">
              {[
                [t.step1Title, t.step1Body],
                [t.step2Title, t.step2Body],
                [t.step3Title, t.step3Body],
              ].map(([title, body], i) => (
                <li key={i} className="flex gap-3">
                  <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
                    {num(i + 1, lang)}
                  </span>
                  <div>
                    <div className="font-semibold">{title}</div>
                    <div className="text-[13px] leading-normal text-muted-foreground">{body}</div>
                  </div>
                </li>
              ))}
            </ol>
          </CardContent>
        </Card>

        {thinkers && thinkers.length > 0 && (
          <Card className="gap-3">
            <CardHeader>
              <CardTitle className="text-[15px]">{t.topThinkers}</CardTitle>
              <CardDescription>{t.byChinta}</CardDescription>
            </CardHeader>
            <CardContent>
              <ol className="flex flex-col gap-3">
                {thinkers.map((p) => (
                  <li key={p.id}>
                    <Link href={`/u/${p.id}`} className="flex items-center gap-2.5">
                      <Avatar className="size-8 border">
                        <AvatarFallback className="text-xs font-semibold">{initials(p.display_name)}</AvatarFallback>
                      </Avatar>
                      <span className="flex-1 truncate font-medium">{p.display_name}</span>
                      <span className="text-[13px] font-semibold text-amber-700">{num(p.chinta_score, lang)}</span>
                    </Link>
                  </li>
                ))}
              </ol>
            </CardContent>
          </Card>
        )}

        {daily && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-5">
            <div className="mb-1.5 text-xs font-semibold text-amber-800">{t.dailyQuestion}</div>
            <p className="mb-3.5 text-[15px] leading-relaxed font-medium">{daily.title}</p>
            <Button asChild variant="outline" className="border-amber-300">
              <Link href={`/q/${daily.id}`}>{t.answerIt} →</Link>
            </Button>
          </div>
        )}
      </aside>
    </div>
  );
}
