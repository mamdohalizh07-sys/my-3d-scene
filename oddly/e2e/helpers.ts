import { expect, type Page } from "@playwright/test";

export const unique = () => `p${Date.now()}${Math.floor(Math.random() * 1e6)}@example.com`;

/** Fails the test on any uncaught error or console error. */
export function watch(page: Page) {
  const problems: string[] = [];
  page.on("pageerror", (e) => problems.push(e.message));
  page.on("console", (m) => m.type() === "error" && !/status of 404/.test(m.text()) && problems.push(m.text()));
  return () => expect(problems).toEqual([]);
}

export async function signUp(page: Page, email = unique()) {
  await page.goto("/en/register");
  await page.getByLabel("Name").fill("Tester");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("a-good-password");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("heading", { name: /Hello/ })).toBeVisible();
  return email;
}

export async function logIn(page: Page, email: string, password: string) {
  await page.goto("/en/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByRole("heading", { name: /Hello/ })).toBeVisible();
}

export const score = (page: Page) => page.getByTestId("score").getAttribute("data-score").then(Number);

const seen = { en: ["snore", "honey", "pillow", "cake", "dream"], ar: ["شخير", "عسل", "وسادة", "كعكة", "حلم"] };
const say = {
  en: { of: "of", first: "First symbol", words: "Show the words", yes: "Yes, I saw it", no: "No, it did not", door: "Open the door", sure: "Certain", ask: "Ask me", scene: ["Three", "There was no book", "8:20", "A crescent"], culture: ["Nothing", "Yellow", "Magic mirror on the wall"], notMine: "This is not the symbol I picked" },
  ar: { of: "من", first: "الرمز الأول", words: "اعرض الكلمات", yes: "نعم، رأيتها", no: "لا، لم تظهر", door: "افتح الباب", sure: "متأكد", ask: "اسألني", scene: ["ثلاث", "لم يكن هناك كتاب", "8:20", "هلالاً"], culture: ["لا شيء", "أصفر", "Magic mirror on the wall"], notMine: "هذا ليس الرمز الذي اخترته" },
};

export async function memoryWords(page: Page, l: "en" | "ar") {
  await page.getByRole("button", { name: say[l].first }).click();
  await page.getByRole("button", { name: say[l].words }).click();
  for (let i = 0; i < 10; i++) {
    await expect(page.getByText(`${i + 1} ${say[l].of} 10`, { exact: true })).toBeVisible({ timeout: 25_000 });
    const word = await page.getByTestId("probe").innerText();
    await page.getByRole("button", { name: seen[l].includes(word) ? say[l].yes : say[l].no }).click();
  }
}

/** Plays the whole memory experience without a mistake, through the real interface. */
export async function playMemory(page: Page, l: "en" | "ar") {
  await memoryWords(page, l);
  await page.getByRole("button", { name: say[l].door }).click();
  for (const option of say[l].scene) {
    await page.getByRole("button", { name: option, exact: true }).click({ timeout: 20_000 });
    await page.getByRole("button", { name: say[l].sure }).click();
  }
  for (const [i, cell] of ["7", "12", "6"].entries()) {
    await expect(page.getByText(`${i + 1} ${say[l].of} 3`, { exact: true })).toBeVisible();
    await page.getByRole("button", { name: cell, exact: true }).click();
  }
  await page.getByRole("button", { name: say[l].ask }).click();
  for (const option of say[l].culture) {
    await page.getByRole("button", { name: option, exact: true }).click();
    await page.getByRole("button", { name: say[l].sure }).click();
  }
  await page.getByRole("button", { name: say[l].notMine }).click();
}
