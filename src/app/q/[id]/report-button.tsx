"use client";

import { useState, useTransition } from "react";
import { Flag } from "lucide-react";
import { report } from "@/app/actions";
import type { Dict } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export function ReportButton(props: { targetType: "question" | "answer"; targetId: string; t: Dict; className?: string }) {
  const { t } = props;
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState(false);
  const [reason, setReason] = useState("");
  const [pending, start] = useTransition();

  if (done) return <span className={cn("text-xs text-muted-foreground", props.className)}>{t.reported}</span>;
  if (!open)
    return (
      <Button variant="ghost" size="sm" className={cn("text-muted-foreground", props.className)} onClick={() => setOpen(true)}>
        <Flag /> {t.report}
      </Button>
    );
  return (
    <form
      className={cn("flex w-full flex-wrap items-center gap-2 pt-2", props.className)}
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const r = await report(props.targetType, props.targetId, reason);
          if (r.ok) setDone(true);
        });
      }}
    >
      <Input
        autoFocus
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        placeholder={t.reportReason}
        maxLength={500}
        className="h-9 min-w-48 flex-1"
      />
      <Button type="submit" size="sm" disabled={pending}>
        {t.send}
      </Button>
      <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(false)}>
        {t.cancel}
      </Button>
    </form>
  );
}
