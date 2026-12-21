import { expect, test, type Page } from "@playwright/test";
import { logIn, score, signUp, unique, watch } from "./helpers";

async function playTime(page: Page) {
  await page.goto("/en/experiences/ten-seconds/play");
  for (const seconds of [5, 10, 15]) {
    await expect(page.getByRole("heading", { name: `Stop the clock at ${seconds}` })).toBeVisible();
    const clock = page.getByTestId("clock");
    await clock.click();
    await page.waitForTimeout(seconds * 1000 - 60);
    await clock.click();
    await page.getByRole("button", { name: /Next stage|Show my result/ }).click();
  }
  await expect(page.getByTestId("score")).toBeVisible();
}

async function slide(page: Page, name: string | RegExp, value: number) {
  await page.getByRole("slider", { name }).fill(String(value));
}

async function playIllusion(page: Page) {
  await page.goto("/en/experiences/do-not-trust-your-eyes/play");
  for (const [name, value] of [[/lower line/, 200], [/right circle/, 30], [/right square/, 128]] as const) {
    await slide(page, name, value);
    await page.getByRole("button", { name: /Reveal the truth/ }).click();
    await expect(page.getByText("Exactly equal")).toBeVisible();
    await page.getByRole("button", { name: "Next stage" }).click();
  }
  await slide(page, "Rotation", 45);
  await slide(page, "Height", 35);
  await expect(page.getByRole("heading", { name: "Now it is possible" })).toBeVisible();
  await page.getByRole("button", { name: "Show my result" }).click();
  await expect(page.getByTestId("score")).toBeVisible();
}

async function playQuiz(page: Page) {
  await page.goto("/en/experiences/the-intuition-trap/play");
  for (const answer of ["5", "5 minutes", "Day 47", "Second", "23"]) {
    await page.getByRole("button", { name: answer, exact: true }).click();
    await page.getByRole("button", { name: /Next question|Show my result/ }).click();
  }
  await expect(page.getByTestId("score")).toBeVisible();
}

test("earn points, buy a case with them, and solve it", async ({ page }) => {
  const clean = watch(page);
  await signUp(page);
  await page.goto("/en/store");
  await expect(page.locator("#room-313").getByRole("button", { name: /You need 400 points/ })).toBeDisabled();
  await playTime(page);
  expect(await score(page)).toBeGreaterThan(85);
  await playIllusion(page);
  expect(await score(page)).toBe(100);
  await playQuiz(page);
  expect(await score(page)).toBe(100);

  await page.goto("/en/store");
  const item = page.locator("#room-313");
  await item.getByRole("button", { name: "Unlock for 400 points" }).click();
  await expect(item.getByText("You own this")).toBeVisible();

  await page.goto("/en/experiences/room-313");
  await page.getByRole("link", { name: "Start experience" }).click();
  await page.getByRole("button", { name: "Question the suspects" }).click();
  await page.getByRole("button", { name: "Open the evidence" }).click();
  for (const file of ["Room 313 lock log", "Power report", "The cook's account", "The floor of Room 313"]) await page.getByRole("button", { name: file }).click();
  await expect(page.getByRole("button", { name: "Karim's phone" })).toBeDisabled();
  await page.getByRole("button", { name: "Make an accusation" }).click();
  await page.getByRole("button", { name: "Dr. Nadia" }).click();
  await page.getByRole("button", { name: "Used the missing master card" }).click();
  await page.getByRole("button", { name: "Power report" }).click();
  await page.getByRole("button", { name: "Show my result" }).click();
  await expect(page.getByRole("heading", { name: "Case closed" })).toBeVisible();
  clean();
});

test("purchase request, admin confirmation, membership, and the 3D world", async ({ page, browser }) => {
  const clean = watch(page);
  const email = await signUp(page);
  await page.goto("/en/membership");
  const plan = page.locator("section", { hasText: "ODDLY+ for a month" }).last();
  await plan.getByRole("button", { name: "Request purchase" }).click();
  await expect(plan.getByText("Nothing was charged")).toBeVisible();
  await expect(plan.getByRole("button", { name: "Request under review" })).toBeDisabled();
  await page.goto("/en/admin");
  await expect(page).toHaveURL(/\/en$/); // members are turned away

  const admin = await (await browser.newContext()).newPage();
  await logIn(admin, "admin@example.com", "test-admin-pass");
  await admin.goto("/en/admin/orders");
  const order = admin.locator("li", { hasText: email });
  await order.getByRole("button", { name: "Confirm payment and unlock" }).click();
  await order.getByRole("button", { name: "Confirm payment and unlock" }).click();
  await expect(order.getByText("Completed")).toBeVisible();

  await page.goto("/en/membership");
  await expect(page.getByText("Your membership is active until")).toBeVisible();
  await page.goto("/en/experiences/library-of-dead-stars/play");
  for (const [star, choice] of [["The Twin", "Always by chance"], ["First", "A question with no answer"], ["The Last", "It closes its eyes"], ["The Smith", "Music"], ["The Quiet One", "They turn into birds"]]) {
    await page.getByRole("button", { name: star, exact: true }).click();
    await page.getByRole("button", { name: choice }).click();
  }
  await expect(page.getByRole("heading", { name: "Zeva, the Shifting World" })).toBeVisible();
  clean();
});

test("admin creates a quiz, tests the draft, publishes and sells it", async ({ page, browser }) => {
  const clean = watch(page);
  const slug = `night-quiz-${Date.now()}`;
  await logIn(page, "admin@example.com", "test-admin-pass");
  await page.goto("/en/admin/experiences/new");
  await page.getByLabel("Arabic title").fill("اختبار الليل");
  await page.getByLabel("English title").fill("Night Quiz");
  await page.getByLabel("Address slug").fill(slug);
  const good = await page.getByLabel(/Quiz questions/).inputValue();
  await page.getByLabel(/Quiz questions/).fill(good.replace('"correct": 0', '"correct": 9'));
  await page.getByRole("button", { name: "Create", exact: true }).click();
  await expect(page.getByRole("alert").filter({ hasText: "not valid" })).toBeVisible();
  await expect(page.getByLabel("English title")).toHaveValue("Night Quiz");
  await page.getByLabel(/Quiz questions/).fill(good);
  await page.getByLabel("Access").selectOption("premium");
  await page.getByRole("button", { name: "Create", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Night Quiz" })).toBeVisible();

  const guest = await (await browser.newContext()).newPage();
  expect((await guest.goto(`/en/experiences/${slug}`))?.status()).toBe(404);
  await page.getByLabel("Status").selectOption("published");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Changes saved.")).toBeVisible();
  await expect(page.getByLabel("Status")).toHaveValue("published");

  await page.goto("/en/admin/products/new");
  await page.getByLabel("Arabic title").fill("اختبار الليل");
  await page.getByLabel("English title").fill("Night Quiz");
  await page.getByLabel("Linked experience").selectOption({ label: "Night Quiz" });
  await page.getByLabel("Price", { exact: true }).fill("12.50");
  await page.getByLabel("Address slug").fill(slug);
  await page.getByRole("button", { name: "Create", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Night Quiz" })).toBeVisible();
  await guest.goto("/en/store");
  await expect(guest.locator(`#${slug}`)).toContainText("12.50");

  await page.goto(`/en/experiences/${slug}/play`);
  await page.getByRole("button", { name: "First option" }).click();
  await page.getByRole("button", { name: "Show my result" }).click();
  await expect(page.getByRole("heading", { name: "Result title" })).toBeVisible();

  // Leave the catalogue as it was for the other tests.
  await page.goto("/en/admin/experiences");
  await page.locator("li", { hasText: "Night Quiz" }).last().getByRole("link", { name: "Edit" }).click();
  await page.getByLabel("Status").selectOption("archived");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Changes saved.")).toBeVisible();
  clean();
});

test("admin adjusts points and resets a password; the user changes it back", async ({ page, browser }) => {
  const email = unique();
  const member = await (await browser.newContext()).newPage();
  await signUp(member, email);
  await logIn(page, "admin@example.com", "test-admin-pass");
  await page.goto(`/en/admin/users?q=${encodeURIComponent(email)}`);
  const row = page.locator("main li");
  await expect(row).toHaveCount(1);
  await row.getByLabel("Adjust points").fill("120");
  await row.getByRole("button", { name: "Save changes" }).click();
  await expect(row.getByText("120 points")).toBeVisible();
  await row.getByRole("button", { name: "Create temporary password" }).click();
  await row.getByRole("button", { name: "Create temporary password" }).click();
  const secret = await row.locator("code").innerText();

  await member.goto("/en/account");
  await expect(member).toHaveURL(/login/); // old session is gone
  await logIn(member, email, secret);
  await expect(member.getByTestId("balance")).toHaveText("120");
  await member.getByLabel("Current password").fill(secret);
  await member.getByLabel("New password").fill("my-own-password");
  await member.getByRole("button", { name: "Change password" }).click();
  await expect(member.getByText("Password changed")).toBeVisible();
  await member.getByRole("button", { name: "Log out" }).click();
  await logIn(member, email, "my-own-password");
});
