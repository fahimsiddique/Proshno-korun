"use client";

import Link from "next/link";
import { useState } from "react";
import { Lock, Sparkles } from "lucide-react";
import type { Dict, Lang } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";

export function AiCard(props: {
  t: Dict;
  lang: Lang;
  joined: boolean;
  unlocked: boolean;
  countdown: string;
  progress: number;
  progressLabel: string;
  busyNote: string;
  ai: { id: string; body: string; note: string | null; followUps: string[] } | null;
  categorySlug: string;
}) {
  const { t } = props;
  const [nudge, setNudge] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const open = props.ai && (props.unlocked || revealed);

  return (
    <Card aria-label={t.aiPerspective} className="gap-0 py-0">
      <div className="flex items-start gap-3 border-b px-5 py-4">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-emerald-200 bg-emerald-50 text-xs font-bold text-emerald-700">
          AI
        </span>
        <div>
          <h2 className="text-[15px] font-semibold">{t.aiPerspective}</h2>
          <p className="mt-0.5 text-xs leading-normal text-muted-foreground">{t.aiLabel}</p>
        </div>
      </div>

      {!props.ai && (
        <div className="flex flex-col gap-2 px-5 py-4">
          <div className="flex justify-between text-[13px]">
            <span className="font-medium">{props.countdown}</span>
            <span className="text-muted-foreground">{props.progressLabel}</span>
          </div>
          <Progress value={props.progress} className="h-1.5" />
          <p className="text-xs text-muted-foreground">{props.busyNote}</p>
          <p className="mt-1 text-[13px] leading-relaxed text-zinc-600">{t.aiPending}</p>
        </div>
      )}

      {props.ai && !open && (
        <div className="flex flex-col gap-3 px-5 py-4">
          {nudge ? (
            <>
              <p className="rounded-lg bg-muted p-3 text-[13px] leading-relaxed text-zinc-700">{t.tryAnsweringFirst}</p>
              <div className="flex flex-wrap gap-2">
                <Button asChild size="sm">
                  <a href="#answer">{t.answerFirst}</a>
                </Button>
                <Button size="sm" variant="outline" onClick={() => setRevealed(true)}>
                  {t.seeAnyway}
                </Button>
              </div>
            </>
          ) : (
            <Button variant="outline" onClick={() => setNudge(true)}>
              <Lock /> {t.seeAi}
            </Button>
          )}
        </div>
      )}

      {open && props.ai && (
        <div className="flex flex-col gap-3 px-5 py-4 text-sm leading-7 text-zinc-800">
          <p className="whitespace-pre-line">{props.ai.body}</p>
          {props.ai.note && (
            <div className="rounded-lg bg-muted px-3 py-2.5 text-[13px] leading-relaxed">{props.ai.note}</div>
          )}
          {props.ai.followUps.length > 0 && (
            <>
              <div className="mt-1 flex items-center gap-1.5 text-[13px] font-semibold">
                <Sparkles className="size-3.5 text-emerald-700" /> {t.followUpsTitle}
              </div>
              {props.ai.followUps.map((f) => (
                <Link
                  key={f}
                  href={`/ask?from=${props.ai!.id}&cat=${props.categorySlug}&text=${encodeURIComponent(f)}`}
                  className="flex gap-2.5 rounded-lg border px-3 py-2.5 text-[13px] leading-normal hover:bg-muted/50"
                >
                  <span className="flex-1">{f}</span>
                  <span className="font-semibold whitespace-nowrap text-emerald-700">{t.askThis} →</span>
                </Link>
              ))}
            </>
          )}
        </div>
      )}
    </Card>
  );
}
