import { NextResponse, type NextRequest } from "next/server";
import { runDueAnswers } from "@/lib/ai-job";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Called every 10 minutes by Supabase pg_cron (see supabase/cron.sql) and daily by Vercel Cron.
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const result = await runDueAnswers(5);
  return NextResponse.json(result);
}
