import "server-only";
import type { Db } from "./index";
import { migrations } from "./migrations";
import { seedExperiences, seedProducts } from "./seed";
import { hashPassword } from "@/lib/password";

/** Migrates, seeds an empty catalogue and ensures the admin. Safe to run on every cold start. */
export async function bootstrap(db: Db) {
  await db.tx(async (t) => {
    await t.query("select pg_advisory_xact_lock(727401)");
    await t.exec(`
      create schema if not exists oddly;
      create table if not exists oddly.migrations (id text primary key, at timestamptz not null default now());
      alter table oddly.migrations enable row level security;
    `);
    const done = new Set((await t.query<{ id: string }>("select id from oddly.migrations")).map((r) => r.id));
    for (const m of migrations) {
      if (done.has(m.id)) continue;
      await t.exec(m.sql);
      await t.query("insert into oddly.migrations(id) values ($1)", [m.id]);
    }

    const [{ n }] = await t.query<{ n: number }>("select count(*)::int as n from oddly.experiences");
    if (n === 0) await seed(t);
    await ensureAdmin(t);
  });
}

async function seed(t: Db) {
  const ids = new Map<string, string>();
  for (const [i, e] of seedExperiences.entries()) {
    const [row] = await t.query<{ id: string }>(
      `insert into oddly.experiences
         (slug, category, engine, access, status, title_ar, title_en, tagline_ar, tagline_en,
          description_ar, description_en, minutes, max_points, sort, config)
       values ($1,$2,$3,$4,'published',$5,$6,$7,$8,$9,$10,$11,$12,$13,$14::text::jsonb) returning id`,
      [e.slug, e.category, e.engine, e.access, e.title.ar, e.title.en, e.tagline.ar, e.tagline.en,
        e.description.ar, e.description.en, e.minutes, e.maxPoints, i * 10, JSON.stringify(e.config ?? {})],
    );
    ids.set(e.slug, row.id);
  }
  for (const [i, p] of seedProducts.entries()) {
    await t.query(
      `insert into oddly.products
         (slug, kind, experience_id, duration_days, title_ar, title_en, description_ar, description_en,
          price_minor, currency, points_price, sort)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,'SAR',$10,$11)`,
      [p.slug, p.kind, p.experience ? ids.get(p.experience) : null, p.durationDays ?? null, p.title.ar, p.title.en,
        p.description.ar, p.description.en, p.priceMinor, p.pointsPrice ?? null, i * 10],
    );
  }
}

/**
 * Addresses are not verified at sign-up, so somebody else may already hold the
 * admin address. Promotion therefore also resets the password and signs out
 * every session. Once the account is an admin, the variables have no effect.
 */
async function ensureAdmin(t: Db) {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) return;
  if (password.length < 8) throw new Error("ADMIN_PASSWORD must be at least 8 characters.");
  const [existing] = await t.query<{ id: string; role: string }>("select id, role from oddly.users where email = $1", [email]);
  if (existing?.role === "admin") return;
  const hash = await hashPassword(password);
  if (existing) {
    await t.query("update oddly.users set role = 'admin', password_hash = $2 where id = $1", [existing.id, hash]);
    await t.query("delete from oddly.sessions where user_id = $1", [existing.id]);
  } else {
    await t.query("insert into oddly.users(email, name, password_hash, role) values ($1, 'ODDLY', $2, 'admin')", [email, hash]);
  }
}
