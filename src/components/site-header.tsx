import Link from "next/link";
import { Plus, Search } from "lucide-react";
import { getDict } from "@/lib/i18n";
import { getSession } from "@/lib/session";
import { num } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/logo";
import { LangToggle } from "@/components/lang-toggle";
import { UserMenu } from "@/components/user-menu";

export async function SiteHeader() {
  const { lang, t } = await getDict();
  const { profile } = await getSession();
  return (
    <header className="border-b bg-card">
      <div className="mx-auto flex min-h-16 max-w-6xl flex-wrap items-center gap-3 px-4 py-3 sm:px-6">
        <Link href="/" aria-label={t.siteName}>
          <Logo name={t.siteName} />
        </Link>
        <form action="/" className="relative order-last w-full sm:order-none sm:ml-4 sm:w-auto sm:max-w-sm sm:flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            name="q"
            placeholder={t.search}
            aria-label={t.search}
            className="h-10 w-full rounded-md border bg-background pr-3 pl-9 text-sm shadow-xs outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          />
        </form>
        <div className="ml-auto flex items-center gap-2">
          <LangToggle lang={lang} />
          <Button asChild size="lg" className="px-4">
            <Link href="/ask">
              <Plus />
              <span className="hidden sm:inline">{t.ask}</span>
            </Link>
          </Button>
          {profile ? (
            <UserMenu
              id={profile.id}
              name={profile.display_name}
              score={num(profile.chinta_score, lang)}
              labels={{ profile: t.profile, settings: t.settings, logout: t.logout, chintaScore: t.chintaScore }}
            />
          ) : (
            <Button asChild variant="outline" size="lg">
              <Link href="/login">{t.login}</Link>
            </Button>
          )}
        </div>
      </div>
    </header>
  );
}
