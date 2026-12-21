import { expect, test } from "@playwright/test";
import { logIn, memoryWords, playMemory, score, signUp, unique, watch } from "./helpers";

test("every public page works in both languages without errors or sideways scroll @mobile", async ({ page }) => {
  const clean = watch(page);
  for (const l of ["ar", "en"]) {
    for (const path of ["", "/experiences", "/experiences?section=mystery", "/experiences/room-313", "/experiences/is-your-memory-lying", "/store", "/membership", "/login", "/register"]) {
      const res = await page.goto(`/${l}${path}`);
      expect(res?.status(), path).toBe(200);
      await expect(page.locator("html")).toHaveAttribute("dir", l === "ar" ? "rtl" : "ltr");
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `${l}${path}`).toBeLessThanOrEqual(0);
    }
  }
  clean();
});

test("home links lead where they say, and the language switch keeps the page", async ({ page }) => {
  await page.goto("/ar");
  await page.getByRole("link", { name: "اختبر ذاكرتك مجاناً" }).click();
  await expect(page).toHaveURL(/\/ar\/experiences\/is-your-memory-lying$/);
  await page.getByRole("link", { name: "English" }).click();
  await expect(page).toHaveURL(/\/en\/experiences\/is-your-memory-lying$/);
  await page.goto("/");
  await expect(page).toHaveURL(/\/en$/);
  await page.getByRole("link", { name: /MYSTERY/ }).first().click();
  await expect(page).toHaveURL(/section=mystery/);
  await expect(page.getByRole("heading", { name: "Room 313" })).toBeVisible();
});

test("mobile menu opens, navigates and closes @mobile", async ({ page, isMobile }) => {
  test.skip(!isMobile);
  await page.goto("/ar");
  await page.getByRole("button", { name: "القائمة" }).click();
  await page.locator("#mobile-menu").getByRole("link", { name: "المتجر" }).click();
  await expect(page).toHaveURL(/\/ar\/store/);
  await expect(page.locator("#mobile-menu")).toHaveCount(0);
});

test("unknown pages are 404, and guests cannot reach private ones", async ({ page }) => {
  expect((await page.goto("/ar/nowhere"))?.status()).toBe(404);
  await expect(page.getByRole("link", { name: "عد إلى البداية" })).toBeVisible();
  expect((await page.goto("/en/experiences/nope"))?.status()).toBe(404);
  await page.goto("/en/account");
  await expect(page).toHaveURL(/\/en\/login\?next=/);
  await page.goto("/en/admin/users");
  await expect(page).toHaveURL(/\/en\/login/);
  await page.goto("/en/experiences/room-313/play");
  await expect(page).toHaveURL(/\/en\/experiences\/room-313$/);
});

test("a guest plays the Arabic memory experience, signs up, and keeps the points @mobile", async ({ page }) => {
  const clean = watch(page);
  await page.goto("/ar/experiences/is-your-memory-lying");
  await page.getByRole("link", { name: "ابدأ التجربة" }).click();
  await playMemory(page, "ar");
  await expect(page.getByRole("heading", { name: "الأرشيف" })).toBeVisible();
  expect(await score(page)).toBe(100);
  await page.getByRole("link", { name: "أنشئ حساباً" }).click();
  await page.getByLabel("الاسم").fill("سارة");
  await page.getByLabel("البريد الإلكتروني").fill(unique());
  await page.getByLabel("كلمة المرور").fill("a-good-password");
  await page.getByRole("button", { name: "إنشاء حساب" }).click();
  await expect(page.getByTestId("balance")).toHaveText("425"); // 300 + 50 + 75
  clean();
});

test("progress is saved mid-way and resumes in another browser", async ({ page, browser }) => {
  const email = await signUp(page);
  await page.goto("/en/experiences/is-your-memory-lying/play");
  await memoryWords(page, "en");
  await expect(page.getByRole("heading", { name: "Enter the room" })).toBeVisible();
  await page.waitForLoadState("networkidle");
  const other = await (await browser.newContext()).newPage();
  await logIn(other, email, "a-good-password");
  await other.getByRole("link", { name: "Continue where you left off" }).click();
  await expect(other.getByRole("heading", { name: "Enter the room" })).toBeVisible();
});

test("a guest's stage survives a reload", async ({ page }) => {
  await page.goto("/en/experiences/the-intuition-trap/play");
  await page.getByRole("button", { name: "5", exact: true }).click();
  await page.getByRole("button", { name: "Next question" }).click();
  await expect(page.getByRole("heading", { name: /5 machines/ })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: /5 machines/ })).toBeVisible();
});

test("sign-up and login explain what went wrong, and keep what was typed", async ({ page }) => {
  const email = await signUp(page);
  await page.getByRole("button", { name: "Log out" }).click();
  await expect(page).toHaveURL(/\/en$/);
  await page.goto("/en/register");
  await page.getByLabel("Name").fill("Again");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("another-password");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText("An account with this email exists")).toBeVisible();
  await expect(page.getByLabel("Name")).toHaveValue("Again");
  await page.goto("/en/login");
  for (const who of [email, unique()]) {
    await page.getByLabel("Email").fill(who);
    await page.getByLabel("Password").fill("wrong-password");
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "do not match" })).toBeVisible();
  }
  await page.goto("/en/login?next=//evil.example");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("a-good-password");
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page).toHaveURL(/localhost:\d+\/en\/account$/);
});
