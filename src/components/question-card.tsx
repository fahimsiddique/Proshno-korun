import Link from "next/link";
import { Clock, CornerDownRight, Lightbulb, MessageCircle } from "lucide-react";
import type { Question } from "@/lib/types";
import type { Dict, Lang } from "@/lib/i18n";
import { catName } from "@/lib/i18n";
import { aiCountdown, num, timeAgo } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export function AiStatusBadge({ q, lang, t }: { q: Pick<Question, "ai_answered_at" | "ai_due_at">; lang: Lang; t: Dict }) {
  const joined = Boolean(q.ai_answered_at);
  return (
    <Badge
      variant="outline"
      className={cn("gap-1.5 font-medium", joined && "border-emerald-200 bg-emerald-50 text-emerald-700")}
    >
      <Clock className="size-3" />
      {joined ? t.aiJoined : aiCountdown(q.ai_due_at, lang)}
    </Badge>
  );
}

export function QuestionCard({ q, lang, t }: { q: Question; lang: Lang; t: Dict }) {
  return (
    <Link
      href={`/q/${q.id}`}
      className="block rounded-xl border bg-card p-5 shadow-sm transition-colors hover:border-zinc-300"
    >
      <div className="mb-2.5 flex flex-wrap items-center gap-2">
        {q.category && <Badge variant="secondary">{catName(q.category, lang)}</Badge>}
        {q.parent_answer_id && (
          <Badge variant="outline" className="border-emerald-200 text-emerald-700">
            <CornerDownRight className="size-3" /> {t.spinOffFrom}
          </Badge>
        )}
        <span className="text-[13px] text-muted-foreground">
          {q.author?.display_name} · {timeAgo(q.created_at, lang)}
        </span>
      </div>
      <h3 className="mb-3.5 text-[17px] leading-relaxed font-semibold">{q.title}</h3>
      <div className="flex flex-wrap items-center gap-4 border-t pt-3 text-[13px] text-zinc-600">
        <span className="flex items-center gap-1.5">
          <MessageCircle className="size-4" />
          {num(q.answer_count, lang)} {t.answers}
        </span>
        <span className="flex items-center gap-1.5 text-amber-700">
          <Lightbulb className="size-4" />
          {num(q.think_count, lang)} {t.madeMeThink}
        </span>
        <span className="ml-auto">
          <AiStatusBadge q={q} lang={lang} t={t} />
        </span>
      </div>
    </Link>
  );
}
