import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { accountsEnabled } from "@/lib/env";
import { isLocale } from "@/lib/i18n";
import { supabaseUser } from "@/lib/supabase/server";

/** Landing point for links in confirmation and password-reset e-mails. */
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const lang = sp.get("lang");
  const locale = isLocale(lang) ? lang : "ar";
  const recovery = sp.get("next") === "reset" || sp.get("type") === "recovery";
  const go = (path: string) => {
    const url = req.nextUrl.clone();
    const [pathname, search = ""] = path.split("?");
    url.pathname = `/${locale}/${pathname}`;
    url.search = search;
    return NextResponse.redirect(url);
  };
  if (!accountsEnabled) return go("login");
  const db = await supabaseUser();
  const code = sp.get("code");
  const tokenHash = sp.get("token_hash");
  let ok = false;
  if (code) ok = !(await db.auth.exchangeCodeForSession(code)).error;
  else if (tokenHash) {
    ok = !(await db.auth.verifyOtp({ token_hash: tokenHash, type: (sp.get("type") ?? "email") as EmailOtpType })).error;
  }
  if (!ok) return go("login?notice=link_invalid");
  return go(recovery ? "reset-password" : "hunt");
}
