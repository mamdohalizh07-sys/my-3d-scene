import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { admin, createUser, login, mailLink, newEmail, PASSWORD } from "./helpers";

type Page = import("@playwright/test").Page;
const submitAuto = (p: Page) => p.locator(".form button.primary").click();
/** Generates without the automatic check, for tests that check by hand. */
const submit = async (p: Page) => {
  const auto = p.getByLabel("أظهر حالة كل اسم مباشرة");
  if (await auto.count()) await auto.uncheck();
  await submitAuto(p);
};

test("guest hunts from the home page without an account", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/ar");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await page.getByLabel("الخانة 1").fill("m");
  await page.getByLabel("الخانة 2").fill("z");
  await submit(page);
  await expect(page.locator(".name")).toHaveCount(20);
  for (const h of await page.locator(".handle").allTextContents()) expect(h).toMatch(/^mz[a-z]{2}$/);
  expect(errors).toEqual([]);
});

test("guest checks TikTok names without an account, up to a daily limit", async ({ page, request }) => {
  await admin.from("provider_state").update({ paused_until: null, page_paused_until: null }).eq("platform", "tiktok");
  await page.setExtraHTTPHeaders({ "x-nf-client-connection-ip": `10.${[1, 2, 3].map(() => Math.floor(Math.random() * 250)).join(".")}` });
  await page.goto("/ar");
  await page.locator("summary").first().click();
  await page.locator("#f-only").fill("tn");
  await page.getByRole("radio", { name: "ثلاثي" }).check();
  await submit(page);
  await expect(page.locator(".name")).toHaveCount(8);
  await page.getByRole("button", { name: "تحقق: ttt" }).click();
  await expect(page.locator('[data-name="ttt"] .tag.taken')).toBeVisible();
  await page.getByRole("button", { name: "تحقق: nnn" }).click();
  await expect(page.locator('[data-name="nnn"] .tag.unconfirmed')).toBeVisible();
  await expect(page.locator('[data-name="nnn"]')).toContainText("لا يوجد حساب بهذا الاسم");
  await expect(page.getByRole("link", { name: "افتحه في TikTok: nnn" })).toHaveAttribute("href", "https://www.tiktok.com/@nnn");

  const ask = (username: string) => page.evaluate(async (u) => {
    const r = await fetch("/api/guest-check", { method: "POST", body: JSON.stringify({ username: u }) });
    return { http: r.status, ...(await r.json()) };
  }, username);
  expect(await ask("npq")).toMatchObject({ http: 200, status: "taken", reason: "private_profile_exists" });
  // A refused page falls back to the official answer and pauses only itself.
  expect(await ask("nxq")).toMatchObject({ http: 200, status: "unconfirmed", reason: "no_public_profile" });
  expect(await ask("npq")).toMatchObject({ http: 200, status: "unconfirmed", reason: "no_public_profile" });
  await admin.from("provider_state").update({ page_paused_until: null }).eq("platform", "tiktok");
  expect(await ask("no spaces")).toMatchObject({ http: 200, status: "invalid" }); // free, never sent out
  for (let i = 0; i < 5; i++) expect(await ask("nab")).toMatchObject({ http: 200, status: "unconfirmed" });
  expect(await ask("nab")).toMatchObject({ http: 429, error: { code: "quota_guest" } });
  await page.getByRole("button", { name: "تحقق: ntn" }).click();
  await expect(page.locator(".msg.warn", { hasText: "انتهت الفحوصات المجانية" })).toBeVisible();
  expect((await request.post("/api/guest-check", { data: { username: "abc" }, headers: { origin: "https://evil.example" } })).status()).toBe(403);

  await page.getByRole("radio", { name: "Snapchat" }).check();
  await submit(page);
  await expect(page.locator(".name").first()).toBeVisible();
  await expect(page.getByRole("button", { name: /^تحقق: / })).toHaveCount(0);
});

test("statuses appear by themselves right after generating", async ({ page }) => {
  await admin.from("provider_state").update({ paused_until: null, page_paused_until: null }).eq("platform", "tiktok");
  await page.setExtraHTTPHeaders({ "x-nf-client-connection-ip": `10.${[1, 2, 3].map(() => Math.floor(Math.random() * 250)).join(".")}` });
  const pick = async () => {
    await page.locator("summary").first().click();
    await page.locator("#f-only").fill("tn");
    await page.getByRole("radio", { name: "ثلاثي" }).check();
    await submitAuto(page);
    await expect(page.locator(".names .tag.taken")).toHaveCount(4);
    await expect(page.locator(".names .tag.unconfirmed")).toHaveCount(4);
    await expect(page.locator(".tag.unchecked")).toHaveCount(0);
  };
  await page.goto("/ar");
  await pick();
  // Two free checks are left: the next list gets them, then says why it stopped.
  await submitAuto(page);
  await expect(page.locator(".msg.warn", { hasText: "انتهت الفحوصات المجانية" })).toHaveCount(1);
  await expect(page.locator(".tag.unchecked")).toHaveCount(6);

  const u = await createUser();
  await login(page, u.email);
  await pick();
  await expect(page.getByText("12 فحص")).toBeVisible();
  await admin.auth.admin.deleteUser(u.id);
});

const wake = async (token?: string) => fetch("http://localhost:3000/api/jobs/hunts", {
  method: "POST", headers: { authorization: `Bearer ${token ?? (await admin.from("hunt_runner").select("secret").single()).data!.secret}` },
});

test("auto hunt runs on the server and goes on with the page closed", async ({ page }) => {
  await admin.from("provider_state").update({ paused_until: null, page_paused_until: null }).eq("platform", "tiktok");
  await admin.from("rate_limits").delete().like("key", "provider:%");
  const u = await createUser();
  await admin.from("subscriptions").update({ plan_id: "pro" }).eq("user_id", u.id);
  await login(page, u.email);
  await page.getByRole("radio", { name: /^صيد تلقائي/ }).check();
  await page.locator("summary").first().click();
  await page.locator("#f-exclude").fill("rpx");
  await page.locator("#f-target").selectOption("20");
  await submitAuto(page);
  await expect(page.locator("[data-hunt]")).toBeVisible();
  await page.goto("about:blank");

  const hunt = async () => (await admin.from("hunts").select("*").eq("user_id", u.id).order("created_at", { ascending: false }).limit(1).single()).data!;
  await expect.poll(async () => (await hunt()).status, { timeout: 20_000 }).toBe("done");
  const h = await hunt();
  expect(h.ending).toBe("reached");
  expect(h.found).toBeGreaterThanOrEqual(20);
  const { data } = await admin.from("usage_daily").select("checked").eq("user_id", u.id).single();
  expect(data!.checked).toBe(h.checked);
  await page.goto("/ar/hunt");
  await expect(page.getByText(/انتهى الصيد/)).toBeVisible();
  await expect(page.locator(".name")).toHaveCount(h.found);
  await expect(page.locator(".names .tag.taken")).toHaveCount(0);

  // While TikTok is paused the hunt waits, survives, and one hunt at a time is the rule.
  await admin.from("provider_state").update({ paused_until: new Date(Date.now() + 60_000).toISOString() }).eq("platform", "tiktok");
  await page.getByRole("radio", { name: /^صيد تلقائي/ }).check();
  await submitAuto(page);
  await expect.poll(async () => (await hunt()).waiting).toBe("paused");
  await expect(page.locator('[data-hunt="running"]')).toBeVisible();
  await expect(page.locator(".form button.primary")).toBeDisabled();
  const again = await page.evaluate(async (params) => (await fetch("/api/hunts", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ params, target: 5 }) })).status, (await hunt()).params);
  expect(again).toBe(409);

  // The wake-up call needs the secret; with it the hunt goes on where it was.
  expect((await wake("wrong")).status).toBe(401);
  await admin.from("provider_state").update({ paused_until: null }).eq("platform", "tiktok");
  await admin.from("hunts").update({ lease_until: new Date().toISOString(), target: 5 }).eq("id", (await hunt()).id);
  expect(await (await wake()).json()).toEqual({ worked: true });
  expect((await hunt()).ending).toBe("reached");
  await expect(page.getByText(/انتهى الصيد/)).toBeVisible();
  expect(await (await wake()).json()).toEqual({ worked: false });

  // Stopping, and a hunt that runs out of names.
  await admin.from("provider_state").update({ paused_until: new Date(Date.now() + 60_000).toISOString() }).eq("platform", "tiktok");
  await submitAuto(page);
  await page.getByRole("button", { name: "إيقاف" }).click();
  await expect(page.getByText("أوقفت الصيد.")).toBeVisible();
  await admin.from("provider_state").update({ paused_until: null }).eq("platform", "tiktok");
  await page.goto("/ar/hunt");
  await page.getByRole("radio", { name: /^صيد تلقائي/ }).check();
  await page.locator("summary").first().click();
  await page.locator("#f-only").fill("tn");
  await page.getByRole("radio", { name: "ثلاثي" }).check();
  await page.getByLabel("الخانة 1").fill("t");
  await submitAuto(page);
  await expect(page.getByText("هذه كل الأسماء الجديدة التي تطابق شروطك", { exact: false })).toBeVisible({ timeout: 15_000 });
  await expect(page.locator(".name")).toHaveCount(0);

  // A plain list can hide its taken names.
  await page.getByRole("radio", { name: /^قائمة/ }).check();
  await page.locator("#f-only").fill("tk");
  await page.getByLabel("الخانة 1").fill("");
  await submitAuto(page);
  await expect(page.locator(".names .tag.taken")).not.toHaveCount(0);
  await expect(page.locator(".tag.unchecked")).toHaveCount(0);
  await page.getByLabel(/^أخفِ المحجوز/).check();
  await expect(page.locator(".names .tag.taken")).toHaveCount(0);
  await expect(page.locator(".names .tag.unconfirmed")).not.toHaveCount(0);
  await admin.auth.admin.deleteUser(u.id);
});

test("youtube: guests, members and hunts, and a used-up quota stops only youtube", async ({ page }) => {
  await admin.from("provider_state").update({ paused_until: null, page_paused_until: null }).in("platform", ["tiktok", "youtube"]);
  await admin.from("rate_limits").delete().like("key", "provider:%");
  await page.setExtraHTTPHeaders({ "x-nf-client-connection-ip": `10.${[1, 2, 3].map(() => Math.floor(Math.random() * 250)).join(".")}` });
  const pick = async () => {
    await page.getByRole("radio", { name: "YouTube" }).check();
    await page.locator("summary").first().click();
    await page.locator("#f-only").fill("tn");
    await page.getByRole("radio", { name: "ثلاثي" }).check();
  };
  await page.goto("/ar");
  await pick();
  await submitAuto(page);
  await expect(page.locator(".names .tag.taken")).toHaveCount(4);
  await expect(page.locator(".names .tag.unconfirmed")).toHaveCount(4);
  await expect(page.getByRole("link", { name: "افتحه في YouTube: nnn" })).toHaveAttribute("href", "https://www.youtube.com/@nnn");

  const u = await createUser();
  await login(page, u.email);
  await pick();
  await page.getByRole("radio", { name: /^صيد تلقائي/ }).check();
  await page.locator("#f-target").selectOption("5");
  await submitAuto(page);
  await expect(page.getByText("هذه كل الأسماء الجديدة التي تطابق شروطك", { exact: false })).toBeVisible({ timeout: 15_000 });
  await expect(page.locator(".names .tag.unconfirmed")).toHaveCount(4);

  await page.getByRole("radio", { name: /^قائمة/ }).check();
  await page.locator("#f-only").fill("");
  await page.locator("#f-count").selectOption("10");
  await page.getByLabel("الخانة 1").fill("q");
  await submitAuto(page);
  await expect(page.locator(".note").first()).toBeVisible();
  const { data } = await admin.from("provider_state").select("platform, paused_until").in("platform", ["tiktok", "youtube"]).order("platform");
  expect(data!.find((x) => x.platform === "youtube")!.paused_until).not.toBeNull();
  expect(data!.find((x) => x.platform === "tiktok")!.paused_until).toBeNull();
  await admin.from("provider_state").update({ paused_until: null }).eq("platform", "youtube");
  await admin.auth.admin.deleteUser(u.id);
});

test("impossible and invalid conditions explain themselves", async ({ page }) => {
  await page.goto("/ar");
  await page.getByLabel("حروف a-z").uncheck();
  await submit(page);
  await expect(page.locator(".msg.err")).toHaveText("اختر الحروف أو الأرقام على الأقل.");
  await page.getByRole("radio", { name: "Snapchat" }).check();
  await page.getByLabel("أرقام 0-9").check();
  await submit(page);
  await expect(page.getByText("لا يوجد اسم جديد يطابق هذه الشروط")).toBeVisible();
});

test("sign up, confirm by e-mail, recover the password, delete the account", async ({ page }) => {
  const email = newEmail();
  await page.goto("/ar/signup");
  await page.locator("#name").fill("سارة");
  await page.locator("#email").fill(email);
  await page.locator("#password").fill("short");
  await page.locator("form button.primary").click();
  await expect(page.locator(".msg.err")).toContainText("8 أحرف");
  await page.locator("#password").fill(PASSWORD);
  await page.locator("form button.primary").click();
  await expect(page.locator(".msg.ok")).toContainText(email);
  await page.goto(await mailLink(email));
  await page.waitForURL("**/ar/hunt");

  await page.goto("/ar/account");
  await expect(page.locator("#displayName")).toHaveValue("سارة");
  await page.getByRole("button", { name: "تسجيل الخروج" }).click();
  await page.waitForURL("**/ar");
  await page.goto("/ar/hunt");
  await expect(page).toHaveURL(/\/ar\/login/);

  await page.locator("#email").fill(email);
  await page.locator("#password").fill("Wrong12345");
  await page.locator("form button.primary").click();
  await expect(page.locator(".msg.err")).toContainText("غير مطابقة");

  await page.goto("/ar/forgot-password");
  await page.locator("#email").fill(email);
  await page.locator("form button.primary").click();
  await expect(page.locator(".msg.ok")).toBeVisible();
  await page.goto(await mailLink(email));
  await page.waitForURL("**/ar/reset-password");
  await page.locator("#password").fill("NewPassw0rd1");
  await page.locator("form button.primary").click();
  await page.waitForURL(/password_updated|hunt/);

  await page.goto("/ar/account");
  await page.getByRole("button", { name: "حذف حسابي" }).click();
  await page.locator("#del-pw").fill("Wrong12345");
  await page.getByRole("button", { name: "حذف نهائي" }).click();
  await expect(page.locator("dialog .msg.err")).toBeVisible();
  await page.locator("#del-pw").fill("NewPassw0rd1");
  await page.getByRole("button", { name: "حذف نهائي" }).click();
  await page.waitForURL(/account_deleted/);
  await expect(page.locator(".msg.ok")).toBeVisible();
  await page.goto("/ar/hunt");
  await expect(page).toHaveURL(/login/);
});

test("e-mail links work in another browser, and a used link says so", async ({ page, browser }) => {
  const email = newEmail();
  await page.goto("/ar/signup");
  await page.locator("#email").fill(email);
  await page.locator("#password").fill(PASSWORD);
  await page.locator("form button.primary").click();
  await expect(page.locator(".msg.ok")).toContainText(email);
  const confirm = await mailLink(email);
  const mailApp = await (await browser.newContext()).newPage();
  await mailApp.goto(confirm);
  await mailApp.waitForURL("**/ar/hunt");

  await page.goto("/ar/forgot-password");
  await page.locator("#email").fill(email);
  await page.locator("form button.primary").click();
  await expect(page.locator(".msg.ok")).toBeVisible();
  const recover = await mailLink(email);
  const other = await (await browser.newContext()).newPage();
  await other.goto(recover);
  await other.waitForURL("**/ar/reset-password");
  expect(other.url()).not.toContain("access_token");
  await other.getByLabel("إظهار كلمة المرور").check();
  await expect(other.locator("#password")).toHaveAttribute("type", "text");
  await other.locator("#password").fill("NewPassw0rd1");
  await other.locator("form button.primary").click();
  await other.waitForURL(/password_updated|\/hunt/);

  await page.goto(recover);
  await page.waitForURL(/link_invalid/);
  await expect(page.locator(".msg.warn")).toContainText("نسيت كلمة المرور؟");
});

test("member: hunt, check, manual confirm, favourite, filter, export, history", async ({ page }) => {
  const u = await createUser();
  await login(page, u.email);
  // Two starting letters: "t" is taken in the stub, "n" has no profile.
  await page.locator("summary").first().click();
  await page.locator("#f-only").fill("tn");
  await page.getByRole("radio", { name: "ثلاثي" }).check();
  await submit(page);
  await expect(page.locator(".name")).toHaveCount(8);
  await expect(page.getByText("هذه كل الأسماء الجديدة")).toBeVisible();
  await expect(page.getByText("المتبقي اليوم: 292 توليد")).toBeVisible();

  await page.getByRole("button", { name: "تحقق من 8 اسماً" }).click();
  await expect(page.locator(".toast")).toContainText("اكتمل فحص 8", { timeout: 20_000 });
  await expect(page.locator(".tag.taken")).toHaveCount(4);
  await expect(page.locator(".tag.unconfirmed")).toHaveCount(4);
  await expect(page.locator(".tag.available_confirmed")).toHaveCount(0);
  await expect(page.getByText("آخر تحقق:")).toHaveCount(8);

  await page.getByRole("button", { name: "أعد التحقق: nnn" }).click();
  await expect(page.locator('[data-name="nnn"] .note')).toContainText("فُحص قبل قليل");

  await page.getByRole("button", { name: "جرّبه في التطبيق: nnn" }).click();
  await page.getByRole("button", { name: "قبله، الاسم متاح" }).click();
  await expect(page.locator('[data-name="nnn"] .tag.available_confirmed')).toBeVisible();
  // An official "nothing found" must not overwrite the user's own confirmation.
  await page.getByRole("button", { name: "أعد التحقق: nnn" }).click();
  await expect(page.locator('[data-name="nnn"] .note')).toContainText("أبقينا نتيجة تجربتك");
  await expect(page.locator('[data-name="nnn"] .tag.available_confirmed')).toBeVisible();

  await page.getByRole("button", { name: "أضف إلى المفضلة: nnn" }).click();
  await expect(page.getByRole("button", { name: "أزل من المفضلة: nnn" })).toBeVisible();

  // The same search finds nothing new and costs nothing.
  await submit(page);
  await expect(page.getByText("لا يوجد اسم جديد يطابق")).toBeVisible();
  await expect(page.getByText("المتبقي اليوم: 292 توليد")).toBeVisible();

  await page.goto("/ar/favorites");
  await expect(page.locator(".name")).toHaveCount(1);
  await page.goto("/ar/library?status=taken");
  await expect(page.locator(".name")).toHaveCount(4);
  const [csv] = await Promise.all([page.waitForEvent("download"), page.getByText("تصدير CSV").click()]);
  const text = readFileSync(await csv.path(), "utf8");
  expect(text.trim().split("\r\n")).toHaveLength(5);
  expect(text).toContain("محجوز");
  await page.goto("/ar/library");
  const [xlsx] = await Promise.all([page.waitForEvent("download"), page.getByText("تصدير Excel").click()]);
  expect(readFileSync(await xlsx.path()).subarray(0, 2).toString()).toBe("PK");

  await page.getByRole("button", { name: "حذف الاسم: ttt" }).click();
  await expect(page.locator(".name")).toHaveCount(7);

  await page.goto("/ar/dashboard");
  for (const [k, v] of Object.entries({ generated: 8, checked: 7, available: 1, unconfirmed: 3, taken: 3, searches: 2 }))
    await expect(page.locator(`[data-stat="${k}"]`)).toHaveText(String(v));

  await page.goto("/ar/history");
  await page.getByRole("button", { name: "حذف" }).last().click();
  await page.locator("dialog[open] .btn.danger").click();
  await expect(page.locator(".list > li")).toHaveCount(1);
  await page.goto("/ar/library");
  await expect(page.locator(".name")).toHaveCount(1); // the favourite stays
  await page.goto("/ar/history?tab=log");
  await expect(page.getByText("تصدير", { exact: false }).first()).toBeVisible();
  await admin.auth.admin.deleteUser(u.id);
});

test("snapchat runs in candidate mode and never calls out", async ({ page, request }) => {
  const u = await createUser();
  await login(page, u.email, "en");
  await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
  await page.getByRole("radio", { name: "Snapchat" }).check();
  const before = await (await request.get("http://127.0.0.1:4010/hits")).text();
  await submit(page);
  await expect(page.locator(".name")).toHaveCount(20);
  await expect(page.getByText("Candidate mode")).toBeVisible();
  await expect(page.getByRole("button", { name: /^Check/ })).toHaveCount(0);
  await page.getByRole("button", { name: /^Try it in the app/ }).first().click();
  await page.getByRole("button", { name: "Refused, it's taken" }).click();
  await expect(page.locator(".tag.taken")).toHaveCount(1);
  expect(await (await request.get("http://127.0.0.1:4010/hits")).text()).toBe(before);
  await admin.auth.admin.deleteUser(u.id);
});

test("a busy site makes the check wait and carry on by itself", async ({ page }) => {
  const u = await createUser();
  await login(page, u.email);
  await page.getByLabel("الخانة 1").fill("n");
  await page.getByLabel("الخانة 2").fill("a"); // the stub gives other second letters a meaning
  await page.locator("#f-count").selectOption("20");
  await submit(page);
  await expect(page.locator(".name")).toHaveCount(20);
  let calls = 0;
  await page.route("**/api/check", (r) => (calls++ ? r.continue() : r.fulfill({ json: { results: [], remaining: 20, stopped: "busy" } })));
  await page.getByRole("button", { name: "تحقق من 20 اسماً" }).click();
  await expect(page.locator(".toast")).toContainText("ننتظر قليلاً");
  await expect(page.locator(".tag.unconfirmed")).toHaveCount(20, { timeout: 25_000 });
  expect(calls).toBe(3);
  await expect(page.getByText("0 فحص")).toBeVisible();
  await admin.auth.admin.deleteUser(u.id);
});

test("a 429 pauses checks for everyone and keeps quota and status", async ({ page, request }) => {
  const u = await createUser();
  await login(page, u.email);
  await page.getByLabel("الخانة 1").fill("r");
  await page.locator("#f-count").selectOption("10");
  await submit(page);
  await expect(page.locator(".name")).toHaveCount(10);
  const hits = async () => Number(await (await request.get("http://127.0.0.1:4010/hits")).text());
  const before = await hits();
  await page.getByRole("button", { name: "تحقق من 10 اسماً" }).click();
  await expect(page.locator(".note").first()).toBeVisible();
  await expect(page.getByRole("button", { name: "تحقق من 10 اسماً" })).toBeEnabled();
  // Up to five names are asked at once; after the refusal nothing more goes out.
  const sent = (await hits()) - before;
  expect(sent).toBeGreaterThan(0);
  expect(sent).toBeLessThanOrEqual(5);
  await expect(page.locator(".tag.unchecked")).toHaveCount(10);
  await expect(page.getByText("20 فحص")).toBeVisible();
  await admin.from("provider_state").update({ paused_until: null }).eq("platform", "tiktok");
  await admin.auth.admin.deleteUser(u.id);
});

test("plan request, admin panel, limits and suspension", async ({ page, browser }) => {
  const boss = await createUser("admin");
  const u = await createUser();
  await login(page, u.email);
  await page.goto("/ar/admin");
  await expect(page.getByText("الصفحة غير موجودة")).toBeVisible();
  expect(await page.evaluate(async () => (await fetch("/api/admin/settings", { method: "PATCH", body: "{}" })).status)).toBe(403);
  await page.goto("/ar/pricing");
  await page.getByRole("button", { name: "اطلب هذه الخطة" }).first().click();
  await expect(page.getByText("وصل طلبك")).toBeVisible();

  const ap = await (await browser.newContext()).newPage();
  await login(ap, boss.email);
  await ap.goto("/ar/admin/reports");
  const card = ap.locator("section.panel").filter({ hasText: u.email });
  await card.locator("select").selectOption("resolved");
  await card.locator("textarea").fill("تمت الترقية");
  await card.getByRole("button").click();
  await expect(ap.locator(".toast")).toHaveText("تم التحديث");

  await ap.goto(`/ar/admin/users?q=${encodeURIComponent(u.email)}`);
  await expect(ap.locator(".list > li")).toHaveCount(1);
  await ap.getByLabel(`الخطة: ${u.email}`).selectOption("pro");
  await expect(ap.locator(".toast")).toBeVisible();
  await page.goto("/ar/pricing");
  await expect(page.locator(".plan").nth(1)).toContainText("خطتك الحالية");
  await page.goto("/ar/report");
  await expect(page.getByText("تمت الترقية")).toBeVisible();

  await ap.goto("/ar/admin/settings");
  await ap.locator('[name="generation_enabled"]').uncheck();
  await ap.locator("form button.primary").click();
  await expect(ap.locator(".toast")).toHaveText("تم التحديث");
  await page.goto("/ar/hunt");
  await submit(page);
  await expect(page.locator(".msg.err")).toContainText("متوقف مؤقتاً");
  await admin.from("app_settings").update({ generation_enabled: true }).eq("id", true);

  await ap.goto(`/ar/admin/users?q=${encodeURIComponent(u.email)}`);
  await ap.getByRole("button", { name: "إيقاف" }).click();
  await expect(ap.getByText("موقوف", { exact: false }).first()).toBeVisible();
  await expect(ap.getByRole("button", { name: "إعادة التفعيل" })).toBeVisible();
  await page.goto("/ar/hunt");
  await expect(page).toHaveURL(/account/);
  await expect(page.getByText("حسابك موقوف")).toBeVisible();

  for (const p of ["", "/plans", "/errors"]) {
    await ap.goto(`/ar/admin${p}`);
    await expect(ap.locator("h1")).toHaveText("الإدارة");
  }
  await ap.goto("/ar/admin/plans");
  const pro = ap.locator("form").nth(1);
  await pro.locator('[name="price_monthly"]').fill("29.5");
  await pro.getByRole("button").click();
  await expect(ap.locator(".toast")).toHaveText("تم التحديث");
  await ap.goto("/ar/pricing");
  await expect(ap.getByText("29.5 SAR")).toBeVisible();
  await admin.from("plans").update({ price_monthly: null }).eq("id", "pro");

  await ap.goto(`/ar/admin/users?q=${encodeURIComponent(u.email)}`);
  await ap.getByRole("button", { name: "حذف" }).click();
  await ap.locator("dialog[open] .btn.danger").click();
  await expect(ap.getByText("لا يوجد مستخدم يطابق البحث.")).toBeVisible();
  await admin.auth.admin.deleteUser(boss.id);
});

test("API refuses cross-site, anonymous and malformed requests", async ({ page, request }) => {
  const post = (data: object, headers = {}) => request.post("/api/generate", { data, headers });
  expect((await post({}, { origin: "https://evil.example" })).status()).toBe(403);
  expect((await post({}, { origin: "http://localhost:3000" })).status()).toBe(401);
  expect((await post({})).status()).toBe(403);
  const u = await createUser();
  await login(page, u.email);
  const status = (path: string, method: string, body?: object) => page.evaluate(async ([p, m, b]) => (await fetch(p as string, { method: m as string, body: b ? JSON.stringify(b) : undefined })).status, [path, method, body] as const);
  expect(await status("/api/generate", "POST", { platform: "tiktok" })).toBe(400);
  expect(await status("/api/generate", "POST", { platform: "tiktok", length: 4, style: "random", count: 400, letters: true, digits: true })).toBe(400);
  expect(await status("/api/check", "POST", { ids: ["00000000-0000-4000-8000-000000000000"] })).toBe(404);
  expect(await status("/api/results/nope", "DELETE")).toBe(404);
  const codes = await Promise.all(Array.from({ length: 8 }, () => status("/api/reports", "POST", { type: "bug", message: "hello there" })));
  expect(codes).toContain(429);
  await admin.auth.admin.deleteUser(u.id);
});
