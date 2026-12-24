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
