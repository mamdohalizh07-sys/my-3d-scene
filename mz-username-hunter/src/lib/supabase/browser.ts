"use client";
import { createClient } from "@supabase/supabase-js";
import { createBrowserClient } from "@supabase/ssr";
import { SUPABASE_ANON_KEY, SUPABASE_URL } from "../env";

export const supabaseBrowser = () => createBrowserClient(SUPABASE_URL, SUPABASE_ANON_KEY);

/**
 * Only for calls that send an e-mail link. The cookie client ties such a link
 * to the browser that asked for it (PKCE), which fails when a mail app opens
 * it elsewhere. Links requested here work in any browser and land on
 * /[locale]/auth-link.
 */
export const supabaseMailer = () =>
  createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { flowType: "implicit", persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: "mz-mailer" },
  });
