import { and, asc, eq, sql } from 'drizzle-orm';
import { db, products } from '@/db';
import { Experience } from '@/components/home3d/experience';
import type { ShowcaseItem } from '@/components/home3d/showcase';
import { inr, percentOff } from '@/lib/format';

export const revalidate = 300;

// Showcase order: a mix of kadas and bracelets, best-known designs first.
const PICKS = ['SPA-DK6', 'SPA-B10', 'SPA-K1', 'SPA-B18', 'SPA-K011', 'SPA-B17', 'SPA-8', 'SPA-B14', 'SPA-K2.', 'SPA-B1'];

export default async function HomePage() {
  const inStock = sql`(${products.stock} IS NULL OR ${products.stock} > 0)`;
  const rows = await db.select().from(products)
    .where(and(eq(products.active, true), eq(products.brand, 'Shraddha'), inStock))
    .orderBy(asc(products.price));

  const withPhoto = rows.filter((p) => p.images[0] && !p.images[0].includes('unsplash.com'));
  const picked = [...PICKS.map((s) => withPhoto.find((p) => p.sku === s)).filter((p) => !!p), ...withPhoto.filter((p) => !PICKS.includes(p.sku))].slice(0, 10);
  const items: ShowcaseItem[] = picked.map((p) => ({
    slug: p.slug,
    title: p.highlights[0] || p.name,
    image: p.images[0],
    price: inr(p.price),
    mrp: p.mrp && p.mrp > p.price ? inr(p.mrp) : null,
    off: p.mrp ? percentOff(p.price, p.mrp) : 0,
  }));
  const fromPrice = rows.length ? inr(rows[0].price) : '';
  const fallback = withPhoto.find((p) => p.sku === 'SPA-K011')?.images[0] ?? withPhoto[0]?.images[0] ?? '/logo.png';

  return <Experience items={items} fromPrice={fromPrice} fallbackImage={fallback} />;
}
