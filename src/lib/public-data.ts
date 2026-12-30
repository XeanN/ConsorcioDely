import { unstable_cache } from "next/cache";
import { cache } from "react";

import { CATALOG_TAG, SITE_TAG } from "@/lib/cache-tags";
import { sql } from "@/lib/db";

// Datos que leen las páginas públicas. Se guardan en caché (R2 en producción)
// para que una visita no despierte la base: Neon cobra por tiempo encendida,
// no por cantidad de consultas.
//
// Son solo dos entradas, no una por página: así una URL inventada
// (/producto/no-existe) se resuelve con lo que ya está en caché, sin consultar
// la base ni crear una entrada nueva.
//
// Si se cambia la base sin pasar por el panel (scripts/, SQL directo), el
// cambio se ve al vencer este plazo o con el siguiente deploy.
const MAX_AGE_SECONDS = 60 * 60 * 24;

export type NutritionRow = { label: string; value: string; per100g?: string; dailyValue?: string };

export type PublicCategory = {
  id: string;
  name: string;
  slug: string;
  updatedAt: string;
  count: number;
};

export type PublicProduct = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  categoryId: string;
  categoryName: string;
  categorySlug: string;
  brandId: string;
  brandName: string;
  sku: string | null;
  packSize: string | null;
  r2Key: string | null;
  nutritionServingSize: string | null;
  nutritionServingsPerContainer: string | null;
  nutritionFacts: NutritionRow[] | null;
  updatedAt: string;
};

export type PublicVariant = {
  id: string;
  productId: string;
  presentation: string | null;
  weight: string;
  packSize: string | null;
  sku: string | null;
  r2Key: string | null;
};

export type PublicBrand = { id: string; name: string; slug: string };

export type SiteSettings = {
  phone: string | null;
  contactPhone: string | null;
  email: string | null;
  address: string | null;
  legalName: string | null;
  ruc: string | null;
  fiscalAddress: string | null;
  facebookUrl: string | null;
  instagramUrl: string | null;
  twitterUrl: string | null;
  tiktokUrl: string | null;
  youtubeUrl: string | null;
  complaintsBookUrl: string | null;
};

// El caché guarda JSON: las fechas se pasan a texto acá para que el tipo sea
// el mismo venga el dato de la base o del caché.
function withIsoDate<T extends { updatedAt: Date | string }>(row: T) {
  return { ...row, updatedAt: new Date(row.updatedAt).toISOString() };
}

// Solo productos activos y categorías con al menos uno, ya en el orden del
// catálogo (posición de la categoría, luego posición del producto).
const loadCatalog = unstable_cache(
  async () => {
    const [categories, products, variants, brands] = await Promise.all([
      sql()`
        SELECT c.id, c.name, c.slug, c."updatedAt", count(p.id)::int as count
        FROM categories c
        JOIN products p ON p."categoryId" = c.id AND p.active = true
        GROUP BY c.id, c.name, c.slug, c."updatedAt", c.position
        ORDER BY c.position ASC
      `,
      sql()`
        SELECT
          p.id, p.name, p.slug, p.description, p.sku, p."packSize", p."updatedAt",
          p."nutritionServingSize", p."nutritionServingsPerContainer", p."nutritionFacts",
          p."categoryId", c.name as "categoryName", c.slug as "categorySlug",
          p."brandId", b.name as "brandName",
          m."r2Key" as "r2Key"
        FROM products p
        JOIN categories c ON c.id = p."categoryId"
        JOIN brands b ON b.id = p."brandId"
        LEFT JOIN media m ON m.id = p."mediaId"
        WHERE p.active = true
        ORDER BY c.position ASC, p.position ASC
      `,
      sql()`
        SELECT v.id, v."productId", v.presentation, v.weight, v."packSize", v.sku, m."r2Key" as "r2Key"
        FROM variants v
        JOIN products p ON p.id = v."productId" AND p.active = true
        LEFT JOIN media m ON m.id = v."mediaId"
        WHERE v.active = true
        ORDER BY v.position ASC
      `,
      sql()`SELECT id, name, slug FROM brands`,
    ]);

    return {
      categories: (categories as (Omit<PublicCategory, "updatedAt"> & { updatedAt: Date })[]).map(withIsoDate),
      products: (products as (Omit<PublicProduct, "updatedAt"> & { updatedAt: Date })[]).map(withIsoDate),
      variants: variants as PublicVariant[],
      brands: brands as PublicBrand[],
    };
  },
  ["public-catalog"],
  { tags: [CATALOG_TAG], revalidate: MAX_AGE_SECONDS }
);

const loadSite = unstable_cache(
  async () => {
    const [settings, blocks, reps] = await Promise.all([
      sql()`
        SELECT phone, "contactPhone", email, address, "legalName", ruc, "fiscalAddress",
          "facebookUrl", "instagramUrl", "twitterUrl", "tiktokUrl", "youtubeUrl", "complaintsBookUrl"
        FROM site_settings WHERE id = 1 LIMIT 1
      `,
      sql()`SELECT key, value FROM content_blocks`,
      sql()`SELECT whatsapp FROM sales_reps WHERE active = true`,
    ]);

    return {
      settings: (settings[0] as SiteSettings | undefined) ?? null,
      content: Object.fromEntries(
        (blocks as { key: string; value: string }[]).map((b) => [b.key, b.value])
      ) as Record<string, string | undefined>,
      salesWhatsapps: (reps as { whatsapp: string }[]).map((r) => r.whatsapp),
    };
  },
  ["public-site"],
  { tags: [SITE_TAG], revalidate: MAX_AGE_SECONDS }
);

// cache() de React: una sola lectura por visita aunque la pidan el layout, el
// footer y la página.
export const getCatalog = cache(() => loadCatalog());
export const getSite = cache(() => loadSite());
