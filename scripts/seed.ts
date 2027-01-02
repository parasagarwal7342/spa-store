// Loads the starting catalogue (only into an empty table) and creates/updates the owner login.
// Usage: DATABASE_URL=... OWNER_EMAIL=... OWNER_PASSWORD=... npm run db:seed
import { readdirSync, readFileSync } from 'node:fs';
import { randomBytes, scryptSync } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { catalogUpdates, products, users } from '../src/db/schema';
import { productSlug } from '../src/lib/slug';

const url = process.env.DATABASE_URL;
if (!url) throw new Error('Set DATABASE_URL');
const client = postgres(url, { max: 1, ssl: /localhost|127\.0\.0\.1/.test(url) ? false : 'require' });
const db = drizzle(client);

type CatalogItem = { sku: string; slug?: string; brand: string; category: string; name: string; description: string; highlights: string[]; images: string[]; price: number; mrp: number | null };

async function main() {
  const [{ count }] = await db.select({ count: sql<number>`count(*)::int` }).from(products);
  if (count === 0) {
    const catalog: CatalogItem[] = JSON.parse(readFileSync(new URL('./catalog.json', import.meta.url), 'utf8'));
    await db.insert(products).values(catalog.map((p, i) => ({ ...p, slug: p.slug ?? productSlug(p.name, p.sku), featured: i < 8 })));
    console.log(`Inserted ${catalog.length} products.`);
  } else {
    console.log(`Products table already has ${count} rows; catalogue not reloaded.`);
  }

  // Real product photos (from the shop's own YouTube Shorts) replace the old stock placeholder.
  // Only rows still showing a stock photo are touched, so photos uploaded in the admin are kept.
  const photos: Record<string, string> = JSON.parse(readFileSync(new URL('./product-photos.json', import.meta.url), 'utf8'));
  let upgraded = 0;
  for (const [sku, image] of Object.entries(photos)) {
    const res = await db.update(products).set({ images: [image], updatedAt: new Date() })
      .where(sql`${products.sku} = ${sku} AND (${products.images}->>0 LIKE 'https://images.unsplash.com/%' OR jsonb_array_length(${products.images}) = 0)`)
      .returning({ id: products.id });
    upgraded += res.length;
  }
  if (upgraded) console.log(`Real photos added to ${upgraded} products.`);

  // One-off updates (e.g. prices and stock from a Flipkart listing export). Each file runs once,
  // so later edits made in the admin are never overwritten. Product URLs (slugs) are kept.
  type Update = { sku: string; name?: string; description?: string; highlights?: string[]; price?: number; mrp?: number | null; stock?: number | null };
  const dir = new URL('./updates/', import.meta.url);
  for (const file of readdirSync(dir).filter((f) => f.endsWith('.json')).sort()) {
    const [done] = await db.select().from(catalogUpdates).where(sql`${catalogUpdates.name} = ${file}`);
    if (done) continue;
    const updates: Update[] = JSON.parse(readFileSync(new URL(file, dir), 'utf8'));
    let changed = 0;
    await db.transaction(async (tx) => {
      for (const { sku, ...fields } of updates) {
        const res = await tx.update(products).set({ ...fields, updatedAt: new Date() }).where(sql`${products.sku} = ${sku}`).returning({ id: products.id });
        changed += res.length;
      }
      await tx.insert(catalogUpdates).values({ name: file });
    });
    console.log(`Applied ${file}: ${changed} products updated.`);
  }

  const email = process.env.OWNER_EMAIL;
  const password = process.env.OWNER_PASSWORD;
  if (email && password) {
    if (password.length < 10) throw new Error('OWNER_PASSWORD must be at least 10 characters.');
    const salt = randomBytes(16);
    const hash = `scrypt$${salt.toString('hex')}$${scryptSync(password, salt, 64).toString('hex')}`;
    await db.insert(users).values({ name: process.env.OWNER_NAME || 'SPA Owner', email: email.toLowerCase(), passwordHash: hash, role: 'owner' })
      .onConflictDoUpdate({ target: users.email, set: { role: 'owner', passwordHash: hash, updatedAt: new Date() } });
    console.log(`Owner login ready for ${email}.`);
  } else {
    console.log('OWNER_EMAIL / OWNER_PASSWORD not set: owner login unchanged.');
  }
  await client.end();
}

main().catch(async (e) => { console.error(e); await client.end(); process.exit(1); });
