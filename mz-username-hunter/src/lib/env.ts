// NEXT_PUBLIC_ values are inlined at build time, so they must be read by name.
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "").replace(/\/+$/, "");
export const CONTACT_EMAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL ?? "";

/** Accounts need Supabase; without it the site still runs in guest mode. */
export const accountsEnabled = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
