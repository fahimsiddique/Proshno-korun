"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, AlertTriangle, ArrowRight, CornerDownRight, Loader2 } from "lucide-react";
import { submitQuestion, type AskResult } from "@/app/actions";
import type { Dict, Lang } from "@/lib/i18n";
import { num } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

type Cat = { id: number; name: string; example: string };

export function AskForm(props: {
  lang: Lang;
  t: Dict;
  categories: Cat[];
  initialCategory?: number;
  initialTitle: string;
  parent: { answerId: string; questionTitle: string } | null;
}) {
  const { t, lang } = props;
  const router = useRouter();
  const [cat, setCat] = useState(String(props.initialCategory ?? ""));
  const [title, setTitle] = useState(props.initialTitle);
  const [body, setBody] = useState("");
  const [result, setResult] = useState<AskResult | null>(null);
  const [pending, start] = useTransition();
  const example = props.categories.find((c) => String(c.id) === cat)?.example;

  const submit = (acceptUnclear = false) =>
    start(async () => {
      setResult(null);
      const r = await submitQuestion({
        title,
        body,
        categoryId: Number(cat),
        parentAnswerId: props.parent?.answerId ?? null,
        acceptUnclear,
      });
      if (r.status === "posted") {
        router.push(`/q/${r.id}?new=1`);
        return;
      }
      setResult(r);
    });

  const applyRewrite = (text: string) => {
    setTitle(text);
    setResult(null);
  };

  const errorText = (m: string) =>
    m === "login" ? t.loginToAsk : m === "length" ? t.errLength : m === "rate" ? t.errRate : t.errorGeneric;

  return (
    <Card className="gap-0 py-0">
      <form
        className="flex flex-col gap-5 p-6"
        onSubmit={(e) => {
          e.preventDefault();
          submit(false);
        }}
      >
        {props.parent && (
          <div className="flex items-start gap-2 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">
            <CornerDownRight className="mt-0.5 size-4 shrink-0" />
            <span>
              {t.followUpOf} <b>{props.parent.questionTitle}</b>
            </span>
          </div>
        )}

        <div className="flex flex-col gap-2">
          <Label htmlFor="cat">{t.category}</Label>
          <Select value={cat} onValueChange={setCat}>
            <SelectTrigger id="cat" className="h-10 w-full">
              <SelectValue placeholder={t.chooseCategory} />
            </SelectTrigger>
            <SelectContent>
              {props.categories.map((c) => (
                <SelectItem key={c.id} value={String(c.id)}>
                  {c.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {example && (
            <p className="text-[13px] text-muted-foreground">
              {t.exampleFrom} <span className="text-foreground">{example}</span>
            </p>
          )}
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="title">{t.questionLabel}</Label>
          <Textarea
            id="title"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              setResult(null);
            }}
            rows={3}
            maxLength={300}
            required
            minLength={10}
            placeholder={t.questionPlaceholder}
            aria-invalid={result?.status === "closed" || undefined}
            className="text-[17px] leading-relaxed font-medium"
          />
          <div className="flex flex-wrap justify-between gap-2 text-[13px] text-muted-foreground">
            <span>{t.langAuto}</span>
            <span>
              {num(title.length, lang)} / {num(300, lang)}
            </span>
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="body">
            {t.contextLabel}
          </Label>
          <Textarea
            id="body"
            value={body}
            onChange={(e) => setBody(e.target.value)}
            rows={3}
            maxLength={4000}
            placeholder={t.contextPlaceholder}
          />
        </div>

        {pending && (
          <div role="status" className="flex items-center gap-2.5 rounded-lg border p-4 font-medium">
            <Loader2 className="size-4 animate-spin" /> {t.checking}
          </div>
        )}

        {result?.status === "closed" && (
          <Alert variant="destructive" className="border-red-200 bg-red-50">
            <AlertCircle />
            <AlertTitle>{t.closedTitle}</AlertTitle>
            <AlertDescription className="gap-2.5">
              <p>{result.check.reason || t.closedHelp}</p>
              <p className="text-red-900/80">{t.closedHelp}</p>
              <div className="w-full rounded-md border bg-background p-3 text-base font-medium text-foreground">
                {result.check.suggested_rewrite}
              </div>
              <div className="flex flex-wrap gap-2">
                <Button type="button" onClick={() => applyRewrite(result.check.suggested_rewrite)}>
                  {t.useRewrite}
                </Button>
                <Button type="button" variant="outline" className="text-foreground" onClick={() => applyRewrite("")}>
                  {t.writeAgain}
                </Button>
              </div>
            </AlertDescription>
          </Alert>
        )}

        {result?.status === "unclear" && (
          <Alert className="border-amber-200 bg-amber-50 text-amber-900">
            <AlertTriangle />
            <AlertTitle>{t.unclearTitle}</AlertTitle>
            <AlertDescription className="gap-2.5 text-amber-900/90">
              <p>{result.check.reason || t.unclearHelp}</p>
              <p>{t.unclearHelp}</p>
              <div className="w-full rounded-md border bg-background p-3 text-base font-medium text-foreground">
                {result.check.suggested_rewrite}
              </div>
              <div className="flex flex-wrap gap-2">
                <Button type="button" onClick={() => applyRewrite(result.check.suggested_rewrite)}>
                  {t.useRewrite}
                </Button>
                <Button type="button" variant="outline" className="text-foreground" onClick={() => submit(true)}>
                  {t.postAnyway}
                </Button>
              </div>
            </AlertDescription>
          </Alert>
        )}

        {result?.status === "blocked" && (
          <Alert variant="destructive">
            <AlertCircle />
            <AlertTitle>{t.blockedAbuse}</AlertTitle>
          </Alert>
        )}

        {result?.status === "error" && (
          <Alert variant="destructive">
            <AlertCircle />
            <AlertTitle>{errorText(result.message)}</AlertTitle>
          </Alert>
        )}

        <div className="-mx-6 -mb-6 flex flex-wrap items-center justify-between gap-3 rounded-b-xl border-t bg-muted/40 px-6 py-4">
          <span className="text-[13px] text-muted-foreground">{t.aiWillCheck}</span>
          <Button type="submit" size="lg" className="h-11" disabled={pending || title.trim().length < 10 || !cat}>
            {t.submit} <ArrowRight />
          </Button>
        </div>
      </form>
    </Card>
  );
}
