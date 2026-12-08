"use client";

import { useState } from "react";
import { createBrowserClient } from "@supabase/ssr";
import { Loader2, Mail } from "lucide-react";
import type { Dict } from "@/lib/i18n";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { LogoMark } from "@/components/logo";

function supabase() {
  return createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
}

export function LoginForm({ t, next, error }: { t: Dict; next: string; error?: string }) {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">(error ? "error" : "idle");
  const redirectTo = () => `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`;

  const sendLink = async (e: React.FormEvent) => {
    e.preventDefault();
    setState("sending");
    const { error } = await supabase().auth.signInWithOtp({ email, options: { emailRedirectTo: redirectTo() } });
    setState(error ? "error" : "sent");
  };

  const google = async () => {
    await supabase().auth.signInWithOAuth({ provider: "google", options: { redirectTo: redirectTo() } });
  };

  return (
    <div className="mx-auto flex max-w-sm flex-col px-4 py-12">
      <Card>
        <CardHeader className="items-center text-center">
          <LogoMark className="mx-auto mb-2 size-12" />
          <CardTitle className="text-xl">{t.loginTitle}</CardTitle>
          <CardDescription>{t.tagline}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <Button variant="outline" size="lg" onClick={google}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.8z" />
              <path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0 0 12 24z" />
              <path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6h-4a12 12 0 0 0 0 10.8z" />
              <path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1c.9-2.8 3.6-4.9 6.7-4.9z" />
            </svg>
            {t.google}
          </Button>
          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            <Separator className="flex-1" /> {t.orContinue} <Separator className="flex-1" />
          </div>
          {state === "sent" ? (
            <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">
              {t.linkSent}
            </p>
          ) : (
            <form onSubmit={sendLink} className="flex flex-col gap-3">
              <Label htmlFor="email">{t.emailLabel}</Label>
              <Input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="h-10" autoComplete="email" />
              <Button type="submit" size="lg" disabled={state === "sending"}>
                {state === "sending" ? <Loader2 className="animate-spin" /> : <Mail />} {t.sendLink}
              </Button>
              {state === "error" && <p className="text-sm text-destructive">{t.errorGeneric}</p>}
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
