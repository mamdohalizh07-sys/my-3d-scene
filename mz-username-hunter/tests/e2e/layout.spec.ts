import { expect, test } from "@playwright/test";
import { admin, createUser, login } from "./helpers";

const SIZES = { "iphone-se": [375, 667], "iphone-15": [393, 852], "iphone-15-pro-max": [430, 932], ipad: [820, 1180], desktop: [1440, 900] } as const;
const PUBLIC = ["", "/pricing", "/login", "/signup", "/privacy", "/report"];
const MEMBER = ["/hunt", "/library", "/favorites", "/dashboard", "/history", "/account", "/admin", "/admin/users", "/admin/plans", "/admin/reports", "/admin/errors", "/admin/settings"];

for (const [name, [width, height]] of Object.entries(SIZES))
  for (const locale of ["ar", "en"])
    test(`${name} ${locale}: no overflow, usable touch targets`, async ({ browser }) => {
      const phone = width < 800;
      const page = await (await browser.newContext({ viewport: { width, height }, hasTouch: width < 1000, isMobile: phone })).newPage();
      const audit = async (path: string) => {
        await page.goto(`/${locale}${path}`);
        const problems = await page.evaluate((touch) => {
          const out: string[] = [];
          const doc = document.documentElement;
          if (doc.scrollWidth > innerWidth + 1) out.push(`page is ${doc.scrollWidth}px wide`);
          if (touch) for (const el of document.querySelectorAll<HTMLElement>("button:not(.bars button), a.btn, a.icon, .tabbar a, select, input:not([type=checkbox]):not([type=radio]):not([type=hidden])")) {
            const r = el.getBoundingClientRect();
            if (r.width && r.height < 43.5) out.push(`${el.tagName} "${el.textContent?.trim().slice(0, 20)}" ${Math.round(r.height)}px high`);
          }
          return out;
        }, phone);
        expect(problems, path).toEqual([]);
        if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${name}-${locale}${path.replaceAll("/", "_") || "_home"}.png`, fullPage: true });
      };
      for (const p of PUBLIC) await audit(p);
      const u = await createUser("admin");
      await login(page, u.email, locale);
      await page.getByRole("radio", { name: locale === "ar" ? /^قائمة/ : /^List/ }).check();
      await page.locator(".form label.check input").last().uncheck(); // the automatic check
      await page.locator(".form button.primary").click();
      await expect(page.locator(".name")).toHaveCount(20);
      if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${name}-${locale}_results.png` });
      for (const p of MEMBER) await audit(p);
      await admin.auth.admin.deleteUser(u.id);
    });
