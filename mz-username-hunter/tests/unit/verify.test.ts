import { describe, expect, it, vi } from "vitest";
import { createTikTokVerifier } from "@/lib/verify/tiktok";
import { createSnapchatVerifier } from "@/lib/verify/snapchat";
import { csvCell, toCsv } from "@/lib/export";

const reply = (status: number, body: unknown, headers = {}) =>
  vi.fn(async () => new Response(typeof body === "string" ? body : JSON.stringify(body), { status, headers }));
const run = (f: ReturnType<typeof reply>, name = "abcd") =>
  createTikTokVerifier({ fetchImpl: f as unknown as typeof fetch }).check(name);
const profile = (h: string) => ({ type: "rich", author_url: `https://www.tiktok.com/@${h}` });

describe("tiktok verifier", () => {
  it("public profile = taken", async () => {
    const f = reply(200, profile("AbCd"));
    expect(await run(f)).toMatchObject({ status: "taken", reason: "public_profile_exists", completed: true });
    expect(String((f.mock.calls as unknown[][])[0][0])).toBe(
      "https://www.tiktok.com/oembed?url=https%3A%2F%2Fwww.tiktok.com%2F%40abcd");
  });
  it.each([400, 404])("HTTP %s is never reported as available", async (s) => {
    expect(await run(reply(s, { message: "x" }))).toMatchObject({ status: "unconfirmed", reason: "no_public_profile", completed: true });
  });
  it("a different profile proves nothing", async () => {
    expect(await run(reply(200, profile("other")))).toMatchObject({ status: "unconfirmed", completed: false });
  });
  it("backs off on 429, honouring Retry-After within limits", async () => {
    expect(await run(reply(429, "", { "retry-after": "120" }))).toMatchObject({ reason: "rate_limited", pauseSeconds: 120, completed: false });
    expect((await run(reply(429, "", { "retry-after": "999999" }))).pauseSeconds).toBe(3600);
    expect((await run(reply(429, ""))).pauseSeconds).toBe(900);
  });
  it("stops at a challenge page or 403 and does not retry", async () => {
    const f = reply(200, "<html>captcha</html>");
    expect(await run(f)).toMatchObject({ reason: "blocked", completed: false, pauseSeconds: 900 });
    expect(f).toHaveBeenCalledTimes(1);
    expect(await run(reply(403, ""))).toMatchObject({ reason: "blocked" });
  });
  it("server and network errors are incomplete", async () => {
    expect(await run(reply(500, "oops"))).toMatchObject({ reason: "unexpected_response", completed: false });
    const f = vi.fn(async () => { throw new Error("down"); });
    expect(await run(f as never)).toMatchObject({ reason: "network_error", completed: false });
  });
  it("invalid names never reach the network", async () => {
    const f = reply(200, {});
    expect(await run(f, "abc.")).toMatchObject({ status: "invalid" });
    expect(f).not.toHaveBeenCalled();
  });
});

describe("tiktok profile page", () => {
  const page = (detail: unknown) => `<html><script id="__UNIVERSAL_DATA_FOR_REHYDRATION__" type="application/json">${JSON.stringify({ __DEFAULT_SCOPE__: { "webapp.user-detail": detail } })}</script></html>`;
  const user = (uniqueId: string) => ({ userInfo: { user: { uniqueId } } });
  const both = async (pageReply: () => Response, readPage = true) => {
    const f = vi.fn(async (url: string) => (url.includes("/oembed") ? new Response("{}", { status: 400 }) : pageReply()));
    return { f, r: await createTikTokVerifier({ fetchImpl: f as unknown as typeof fetch }).check("abcd", { readPage }) };
  };
  it("a private account = taken", async () => {
    const { f, r } = await both(() => new Response(page({ statusCode: 10222, ...user("AbCd") })));
    expect(r).toMatchObject({ status: "taken", reason: "private_profile_exists", method: "public_page", completed: true });
    expect(f.mock.calls[1][0]).toBe("https://www.tiktok.com/@abcd");
  });
  it("no account is a candidate, never confirmed", async () => {
    expect((await both(() => new Response(page({ statusCode: 10221 })))).r).toMatchObject({ status: "unconfirmed", reason: "no_account_found", completed: true });
  });
  it("a banned account still holds its name", async () => {
    expect((await both(() => new Response(page({ statusCode: 10221, statusMsg: "user banned" })))).r).toMatchObject({ status: "taken", reason: "account_banned", completed: true });
  });
  it("refusals and challenges keep the official answer and pause the page only", async () => {
    for (const bad of [() => new Response("", { status: 403 }), () => new Response("<html>captcha</html>")]) {
      const { r } = await both(bad);
      expect(r).toMatchObject({ status: "unconfirmed", method: "official_api", reason: "no_public_profile", completed: true, pagePauseSeconds: 1800 });
      expect(r.pauseSeconds).toBeUndefined();
    }
  });
  it("an unknown code or another handle proves nothing", async () => {
    for (const d of [{ statusCode: 10202 }, { statusCode: 0, ...user("other") }, undefined])
      expect((await both(() => new Response(page(d)))).r).toMatchObject({ reason: "no_public_profile" });
  });
  it("is not opened when switched off or when the official answer is enough", async () => {
    expect((await both(() => new Response(""), false)).f).toHaveBeenCalledTimes(1);
    const f = reply(200, profile("abcd"));
    await createTikTokVerifier({ fetchImpl: f as unknown as typeof fetch }).check("abcd", { readPage: true });
    expect(f).toHaveBeenCalledTimes(1);
  });
});

describe("snapchat verifier", () => {
  it("never claims availability", async () => {
    const v = createSnapchatVerifier();
    expect(v.usesNetwork).toBe(false);
    expect(await v.check("abcd")).toMatchObject({ status: "unconfirmed", reason: "no_official_method" });
    expect(await v.check("1abc")).toMatchObject({ status: "invalid" });
  });
});

describe("csv", () => {
  it("escapes quotes and formulas, adds BOM", () => {
    expect(csvCell('a"b')).toBe('"a""b"');
    expect(csvCell("=1+1")).toBe(`"'=1+1"`);
    expect(toCsv(["h"], []).charCodeAt(0)).toBe(0xfeff);
  });
});
