import type { Metadata } from "next";
import { Geist, Hind_Siliguri } from "next/font/google";
import "./globals.css";
import { getDict } from "@/lib/i18n";
import { hasSupabaseEnv } from "@/lib/supabase/server";
import { SiteHeader } from "@/components/site-header";

const geist = Geist({ subsets: ["latin"], variable: "--font-geist" });
const bangla = Hind_Siliguri({ subsets: ["bengali", "latin"], weight: ["400", "500", "600", "700"], variable: "--font-bangla" });

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getDict();
  return {
    title: { default: `${t.siteName} · ${t.tagline}`, template: `%s · ${t.siteName}` },
    description: t.heroSub,
    metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"),
    openGraph: { title: t.siteName, description: t.tagline, type: "website" },
  };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { lang, t } = await getDict();
  return (
    <html lang={lang} className={`${geist.variable} ${bangla.variable}`}>
      <body className="min-h-screen font-sans">
        {hasSupabaseEnv() ? (
          <>
            <SiteHeader />
            {children}
            <footer className="border-t bg-card py-6 text-center text-sm text-muted-foreground">{t.footer}</footer>
          </>
        ) : (
          children
        )}
      </body>
    </html>
  );
}
