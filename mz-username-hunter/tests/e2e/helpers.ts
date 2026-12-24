import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import type { Page } from "@playwright/test";
import { localEnv } from "../local-env";

export const env = localEnv();
export const admin = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
export const PASSWORD = "Passw0rd123";
export const newEmail = () => `e2e-${randomUUID().slice(0, 13)}@example.com`;

export async function createUser(role: "user" | "admin" = "user") {
  const email = newEmail();
  const { data, error } = await admin.auth.admin.createUser({ email, password: PASSWORD, email_confirm: true, user_metadata: { display_name: "ممدوح" } });
  if (error) throw error;
  if (role === "admin") await admin.from("profiles").update({ role }).eq("id", data.user.id);
  return { id: data.user.id, email };
}
export async function login(page: Page, email: string, locale = "ar") {
  await page.goto(`/${locale}/login`);
  await page.locator("#email").fill(email);
  await page.locator("#password").fill(PASSWORD);
  await page.locator("form button.primary").click();
  await page.waitForURL(`**/${locale}/hunt`);
}
/** Reads the newest link sent to an address from the local mail catcher. */
export async function mailLink(email: string): Promise<string> {
  for (let i = 0; i < 40; i++) {
    const list = await (await fetch(`http://127.0.0.1:54324/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`)).json();
    if (list.messages?.length) {
      const mail = await (await fetch(`http://127.0.0.1:54324/api/v1/message/${list.messages[0].ID}`)).json();
      const link = /href="([^"]+)"/.exec(mail.HTML)?.[1];
      if (link) {
        await fetch("http://127.0.0.1:54324/api/v1/messages", { method: "DELETE", headers: { "content-type": "application/json" }, body: JSON.stringify({ IDs: [list.messages[0].ID] }) });
        return link.replaceAll("&amp;", "&");
      }
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error("no mail");
}
