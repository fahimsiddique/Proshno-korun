import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { getDict } from "@/lib/i18n";
import { updateProfile } from "@/app/actions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";

export const metadata = { title: "Settings" };

export default async function SettingsPage() {
  const { profile } = await getSession();
  if (!profile) redirect("/login?next=/settings");
  const { t } = await getDict();
  return (
    <div className="mx-auto max-w-lg px-4 py-10">
      <Card>
        <CardHeader>
          <CardTitle>{t.settings}</CardTitle>
        </CardHeader>
        <CardContent>
          <form action={updateProfile} className="flex flex-col gap-5">
            <div className="flex flex-col gap-2">
              <Label htmlFor="display_name">{t.displayName}</Label>
              <Input id="display_name" name="display_name" defaultValue={profile.display_name} minLength={2} maxLength={40} required className="h-10" />
            </div>
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-2 text-sm font-medium">{t.uiLanguage}</legend>
              {[
                ["bn", "বাংলা"],
                ["en", "English"],
              ].map(([v, l]) => (
                <label key={v} className="flex h-10 items-center gap-2 rounded-md border px-3 text-sm">
                  <input type="radio" name="lang" value={v} defaultChecked={profile.lang === v} /> {l}
                </label>
              ))}
            </fieldset>
            <Button type="submit" size="lg">{t.save}</Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
