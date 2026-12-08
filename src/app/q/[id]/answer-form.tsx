"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Loader2 } from "lucide-react";
import { postAnswer } from "@/app/actions";
import type { Dict, Lang } from "@/lib/i18n";
import { num } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";

const MIN = 200;

export function AnswerForm(props: {
  questionId: string;
  loggedIn: boolean;
  alreadyAnswered: boolean;
  aiJoined: boolean;
  lang: Lang;
  t: Dict;
}) {
  const { t, lang } = props;
  const router = useRouter();
  const [body, setBody] = useState("");
  const [reasoning, setReasoning] = useState("");
  const [showWhy, setShowWhy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  if (!props.loggedIn)
    return (
      <Card id="answer" className="flex-row flex-wrap items-center justify-between gap-3 p-5">
        <span className="text-sm text-muted-foreground">{t.loginToAnswer}</span>
        <Button asChild>
          <Link href={`/login?next=/q/${props.questionId}`}>{t.login}</Link>
        </Button>
      </Card>
    );

  if (props.alreadyAnswered)
    return (
      <Card id="answer" role="status" className="flex-row items-center gap-2.5 p-4 font-medium text-emerald-800">
        <CheckCircle2 className="size-5 text-emerald-700" /> {t.answeredUnlocked}
      </Card>
    );

  const submit = () =>
    start(async () => {
      setError(null);
      const r = await postAnswer({ questionId: props.questionId, body, reasoning });
      if (!r.ok) {
        setError(r.message === "length" ? t.errLength : t.errorGeneric);
        return;
      }
      setBody("");
      setReasoning("");
      router.refresh();
    });

  return (
    <Card id="answer" className="gap-0 py-0">
      <div className="px-6 pt-5">
        <h2 className="font-semibold">{t.yourAnswer}</h2>
        <p className="mt-1 mb-3.5 text-[13px] text-muted-foreground">
          {t.answerHint}
          {!props.aiJoined && <b className="text-amber-700"> {t.beforeAiBonus}</b>}
        </p>
        <Textarea
          aria-label={t.yourAnswer}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          rows={6}
          maxLength={8000}
          placeholder={t.answerPlaceholder}
          className="text-[15px] leading-relaxed"
        />
        <div className="mt-2 mb-3.5 flex items-center gap-3">
          <Progress
            value={Math.min(100, (body.length / MIN) * 100)}
            className={cn("h-1", body.length >= MIN && "[&>[data-slot=progress-indicator]]:bg-emerald-600")}
          />
          <span className="shrink-0 text-xs text-muted-foreground">
            {num(body.length, lang)} / {num(MIN, lang)}
          </span>
        </div>
        {body.length > 0 && body.length < MIN && <p className="mb-3 text-xs text-muted-foreground">{t.shortAnswerNudge}</p>}
        {showWhy ? (
          <Textarea
            aria-label={t.reasoningLabel}
            value={reasoning}
            onChange={(e) => setReasoning(e.target.value)}
            rows={2}
            maxLength={4000}
            placeholder={t.reasoningPlaceholder}
            className="mb-4"
          />
        ) : (
          <button type="button" onClick={() => setShowWhy(true)} className="mb-4 text-[13px] font-medium text-zinc-700 hover:underline">
            + {t.reasoningLabel}
          </button>
        )}
        {error && <p className="mb-3 text-sm text-destructive">{error}</p>}
      </div>
      <div className="flex justify-end rounded-b-xl border-t bg-muted/40 px-6 py-3.5">
        <Button onClick={submit} disabled={pending || body.trim().length === 0}>
          {pending && <Loader2 className="animate-spin" />} {t.postAnswer}
        </Button>
      </div>
    </Card>
  );
}
