import "server-only";
import { cache } from "react";
import { createClient } from "./supabase/server";
import type { Profile } from "./types";

/** Current user + profile, cached per request. */
export const getSession = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return { user: null, profile: null as Profile | null };
  const { data: profile } = await supabase.from("profiles").select("*").eq("id", data.user.id).single();
  return { user: data.user, profile: (profile as Profile | null) ?? null };
});
