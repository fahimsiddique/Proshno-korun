import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { getDict } from "@/lib/i18n";
import { LoginForm } from "./login-form";

export const metadata = { title: "Log in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const sp = await searchParams;
  const next = sp.next?.startsWith("/") && !sp.next.startsWith("//") ? sp.next : "/";
  const { user } = await getSession();
  if (user) redirect(next);
  const { t } = await getDict();
  return <LoginForm t={t} next={next} error={sp.error} />;
}
