"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, CornerDownRight, Lightbulb, Star, Trash2 } from "lucide-react";
import { deleteAnswer, pickAnswer, toggleReaction } from "@/app/actions";
import type { Answer } from "@/lib/types";
import type { Dict, Lang } from "@/lib/i18n";
import { initials, num, timeAgo } from "@/lib/format";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { ReportButton } from "./report-button";
import { cn } from "@/lib/utils";

export function AnswerCard(props: {
  answer: Answer;
  lang: Lang;
  t: Dict;
  isMine: boolean;
  loggedIn: boolean;
  canPick: boolean;
  reacted: { think: boolean; agree: boolean };
}) {
  const { answer: a, t, lang } = props;
  const router = useRouter();
  const [think, setThink] = useState({ on: props.reacted.think, n: a.made_me_think_count });
  const [agree, setAgree] = useState({ on: props.reacted.agree, n: a.agree_count });
  const [, start] = useTransition();
  const canReact = props.loggedIn && !props.isMine;

  const toggle = (type: "made_me_think" | "agree") => {
    if (!props.loggedIn) {
      router.push(`/login?next=/q/${a.question_id}`);
      return;
    }
    const [state, set] = type === "made_me_think" ? [think, setThink] : [agree, setAgree];
    const next = { on: !state.on, n: state.n + (state.on ? -1 : 1) };
    set(next); // optimistic
    start(async () => {
      const r = await toggleReaction(a.id, type, next.on);
      if (!r.ok) set(state);
    });
  };

  return (
    <Card className={cn("gap-0 px-6 py-5", a.is_asker_pick && "border-amber-300")}>
      <div className="mb-3 flex flex-wrap items-center gap-2.5">
        <Avatar className="size-9 border">
          <AvatarFallback className="text-[13px] font-semibold">{initials(a.author?.display_name ?? "?")}</AvatarFallback>
        </Avatar>
        <div className="flex-1">
          <div className="text-sm font-semibold">
            <Link href={`/u/${a.author_id}`}>{a.author?.display_name}</Link>{" "}
            <span className="text-xs font-medium text-amber-700">
              · {t.chinta} {num(a.author?.chinta_score ?? 0, lang)}
            </span>
          </div>
          <div className="text-xs text-muted-foreground">{timeAgo(a.created_at, lang)}</div>
        </div>
        {a.is_asker_pick && (
          <Badge className="border-transparent bg-amber-100 text-amber-800">
            <Star className="fill-current" /> {t.picked}
          </Badge>
        )}
      </div>
      <p className="mb-3 text-[15px] leading-7 whitespace-pre-line text-zinc-800">{a.body}</p>
      {a.reasoning && (
        <div className="mb-3 rounded-lg bg-muted px-3.5 py-2.5 text-sm leading-relaxed whitespace-pre-line text-zinc-700">
          <span className="font-semibold text-foreground">{t.myReasoning} · </span>
          {a.reasoning}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          aria-pressed={think.on}
          disabled={props.isMine}
          onClick={() => toggle("made_me_think")}
          className={cn("text-amber-800", think.on && "border-amber-400 bg-amber-100 hover:bg-amber-100")}
        >
          <Lightbulb /> {t.madeMeThink} <span className="text-muted-foreground">{num(think.n, lang)}</span>
        </Button>
        <Button
          variant="outline"
          size="sm"
          aria-pressed={agree.on}
          disabled={props.isMine}
          onClick={() => toggle("agree")}
          className={cn(agree.on && "border-zinc-400 bg-muted")}
        >
          <Check /> {t.agree} <span className="text-muted-foreground">{num(agree.n, lang)}</span>
        </Button>
        <Button asChild variant="ghost" size="sm" className="text-emerald-700 hover:text-emerald-800">
          <Link href={`/ask?from=${a.id}`}>
            <CornerDownRight /> {t.raisedQuestion}
          </Link>
        </Button>
        <div className="ml-auto flex items-center gap-1">
          {props.canPick && !a.is_asker_pick && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => start(async () => void (await pickAnswer(a.id, a.question_id)))}
            >
              <Star /> {t.pick}
            </Button>
          )}
          {props.isMine && (
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={t.delete}
              onClick={() => {
                if (window.confirm(t.confirmDelete)) start(() => deleteAnswer(a.id, a.question_id));
              }}
            >
              <Trash2 />
            </Button>
          )}
          {canReact && <ReportButton targetType="answer" targetId={a.id} t={t} />}
        </div>
      </div>
    </Card>
  );
}
