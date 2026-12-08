import { getDict } from "@/lib/i18n";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { LogoMark } from "@/components/logo";

export async function SetupNotice() {
  const { t } = await getDict();
  return (
    <main className="mx-auto flex min-h-screen max-w-lg items-center p-6">
      <Card className="w-full">
        <CardHeader>
          <LogoMark className="mb-2 size-12" />
          <CardTitle>{t.setupTitle}</CardTitle>
          <CardDescription>{t.setupBody}</CardDescription>
        </CardHeader>
        <CardContent>
          <pre className="rounded-md bg-muted p-3 text-xs">cp .env.example .env.local</pre>
        </CardContent>
      </Card>
    </main>
  );
}
