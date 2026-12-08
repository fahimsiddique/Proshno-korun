import Link from "next/link";
import { getDict } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { LogoMark } from "@/components/logo";

export default async function NotFound() {
  const { t } = await getDict();
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-4 px-4 py-20 text-center">
      <LogoMark className="size-14" />
      <h1 className="text-2xl font-bold">{t.notFound}</h1>
      <Button asChild>
        <Link href="/">{t.home}</Link>
      </Button>
    </div>
  );
}
