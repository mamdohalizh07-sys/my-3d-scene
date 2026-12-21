import { NextResponse, type NextRequest } from "next/server";

/** Sends any address without a language to the visitor's language (Arabic by default). */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (/^\/(ar|en)(\/|$)/.test(pathname)) return NextResponse.next();
  const saved = request.cookies.get("oddly_locale")?.value;
  const first = request.headers.get("accept-language")?.split(",")[0].toLowerCase() ?? "";
  const locale = saved === "en" || saved === "ar" ? saved : first.startsWith("en") ? "en" : "ar";
  const url = request.nextUrl.clone();
  url.pathname = `/${locale}${pathname === "/" ? "" : pathname}`;
  return NextResponse.redirect(url);
}

export const config = { matcher: ["/((?!_next|api|.*\\..*).*)"] };
