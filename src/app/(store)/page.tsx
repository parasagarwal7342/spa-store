import { and, asc, eq } from 'drizzle-orm';
import { db, products, type Product } from '@/db';
import { Experience, type HomeProduct } from '@/components/home3d/experience';
import { DESIGNS } from '@/components/home3d/scene-state';

export const revalidate = 300;

// Collection order: best-known designs first, a mix of kadas and bracelets.
const PICKS = ['SPA-B10', 'SPA-K011', 'SPA-B18', 'SPA-K2.', 'SPA-B17', 'SPA-9', 'SPA-B14', 'SPA-B1'];

const realPhoto = (p: Product) => !!p.images[0] && !p.images[0].includes('unsplash.com');

/** First sentence of the description = what the design looks like (written from its photo). */
function toHome(p: Product): HomeProduct {
  return {
    id: p.id, slug: p.slug, sku: p.sku, name: p.name, image: p.images[0],
    title: p.highlights[0] || p.name,
    price: p.price, mrp: p.mrp, stock: p.stock,
    line: p.description.split('. ')[0].replace(/\.$/, ''),
  };
}

export default async function HomePage() {
  const rows = await db.select().from(products)
    .where(and(eq(products.active, true), eq(products.brand, 'Shraddha')))
    .orderBy(asc(products.price));
  const shown = rows.filter(realPhoto);
  const bySku = new Map(shown.map((p) => [p.sku, p]));

  const designs = DESIGNS.map((d) => { const p = bySku.get(d.sku); return p ? toHome(p) : null; });
  const inStock = shown.filter((p) => p.stock !== 0);
  const collection = [...PICKS.map((s) => inStock.find((p) => p.sku === s)).filter((p): p is Product => !!p), ...inStock.filter((p) => !PICKS.includes(p.sku))]
    .slice(0, 8).map(toHome);

  return <Experience designs={designs} collection={collection} total={shown.length} fromPrice={inStock[0]?.price ?? rows[0]?.price ?? 0} />;
}
