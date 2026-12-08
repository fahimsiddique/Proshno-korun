"use client";

import { useTransition } from "react";
import { setLang } from "@/app/actions";
import { cn } from "@/lib/utils";

export function LangToggle({ lang }: { lang: "bn" | "en" }) {
  const [pending, start] = useTransition();
  const opt = (value: "bn" | "en", label: string) => (
    <button
      type="button"
      aria-pressed={lang === value}
      disabled={pending}
      onClick={() => start(() => setLang(value))}
      className={cn(
        "h-8 rounded-md px-2.5 text-xs font-medium transition-colors",
        lang === value ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
      )}
    >
      {label}
    </button>
  );
  return (
    <div role="group" aria-label="Language / ভাষা" className="flex rounded-lg bg-muted p-1">
      {opt("bn", "বাংলা")}
      {opt("en", "EN")}
    </div>
  );
}
