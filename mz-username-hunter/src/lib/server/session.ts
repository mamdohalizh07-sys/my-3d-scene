import "server-only";
import { cache } from "react";
import { accountsEnabled } from "../env";
import { supabaseUser } from "../supabase/server";

export interface Plan {
  id: string;
  name_ar: string;
  name_en: string;
  price_monthly: number | null;
  currency: string;
  daily_generate_limit: number;
  daily_check_limit: number;
  max_batch: number;
  max_favorites: number;
  is_active: boolean;
  sort_order: number;
}
export interface Session {
  id: string;
  email: string;
  displayName: string;
  locale: "ar" | "en";
  isAdmin: boolean;
  isSuspended: boolean;
  createdAt: string;
}

export const getSession = cache(async (): Promise<Session | null> => {
  if (!accountsEnabled) return null;
  const db = await supabaseUser();
  const { data, error } = await db.auth.getUser();
  if (error || !data.user) return null;
  const { data: p } = await db.from("profiles").select("*").eq("id", data.user.id).maybeSingle();
  if (!p) return null;
  return {
    id: data.user.id,
    email: data.user.email ?? "",
    displayName: p.display_name,
    locale: p.locale,
    isAdmin: p.role === "admin" && !p.is_suspended,
    isSuspended: p.is_suspended,
    createdAt: p.created_at,
  };
});
