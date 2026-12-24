import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { accountsEnabled, SUPABASE_ANON_KEY, SUPABASE_URL } from "@/lib/env";

const LOCALES = ["ar", "en"];

export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const isApi = pathname.startsWith("/api/") || pathname.startsWith("/auth/");
  const locale = pathname.split("/")[1];

  if (!isApi && !LOCALES.includes(locale)) {
    const saved = req.cookies.get("locale")?.value ?? "";
    const target = LOCALES.includes(saved)
      ? saved
      : /^en\b/i.test(req.headers.get("accept-language") ?? "") ? "en" : "ar";
    const url = req.nextUrl.clone();
    url.pathname = `/${target}${pathname === "/" ? "" : pathname}`;
    return NextResponse.redirect(url);
  }

  const nonce = btoa(crypto.randomUUID());
  const dev = process.env.NODE_ENV === "development";
  const supabase = SUPABASE_URL ? ` ${new URL(SUPABASE_URL).origin}` : "";
  const csp = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "font-src 'self'",
    `connect-src 'self'${supabase}${dev ? " ws:" : ""}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");

  const build = () => {
    const headers = new Headers(req.headers);
    headers.set("x-nonce", nonce);
    headers.set("content-security-policy", csp);
    const res = NextResponse.next({ request: { headers } });
    res.headers.set("content-security-policy", csp);
    if (!isApi) res.cookies.set("locale", locale, { path: "/", maxAge: 31536000, sameSite: "lax" });
    return res;
  };
  let res = build();

  // Refreshes an expiring session so Server Components see a valid one.
  if (accountsEnabled && req.cookies.getAll().some((c) => c.name.startsWith("sb-"))) {
    const db = createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      cookies: {
        getAll: () => req.cookies.getAll(),
        setAll: (list) => {
          for (const { name, value } of list) req.cookies.set(name, value);
          res = build();
          for (const { name, value, options } of list) res.cookies.set(name, value, options);
        },
      },
    });
    await db.auth.getUser();
  }
  return res;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg|apple-icon|manifest.webmanifest|robots.txt|sitemap.xml|opengraph-image).*)"],
};
