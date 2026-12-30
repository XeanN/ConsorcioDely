import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { CatalogFilter } from "@/components/site/CatalogFilter";
import { categoryImageFor } from "@/lib/category-images";
import { publicUrlFor } from "@/lib/media";
import { getCatalog } from "@/lib/public-data";

export const dynamic = "force-dynamic";

// Solo encuentra categorías con al menos un producto activo: las demás dan 404
// en vez de una página vacía.
async function getCategory(slug: string) {
  const { categories } = await getCatalog();
  return categories.find((c) => c.slug === slug) ?? null;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ categoria: string }>;
}): Promise<Metadata> {
  const { categoria } = await params;
  if (categoria === "pae") {
    return {
      title: "Programa de Alimentación Escolar (PAE) — Consorcio Dely",
    };
  }
  const category = await getCategory(categoria);
  if (!category) return {};

  return {
    title: `${category.name} — Catálogo Consorcio Dely`,
    description: `Productos de la categoría ${category.name} en Consorcio Dely. Fabricación y venta directa.`,
    alternates: { canonical: `/catalogo/${category.slug}` },
  };
}

export default async function CategoryPage({
  params,
}: {
  params: Promise<{ categoria: string }>;
}) {
  const { categoria } = await params;
  if (categoria === "pae") {
    redirect("/pae");
  }
  const category = await getCategory(categoria);

  if (!category) {
    notFound();
  }

  // Solo categorías con al menos un producto activo para la barra lateral
  // (mismo criterio que /catalogo — evita links a páginas vacías).
  const { categories: allCategories, products } = await getCatalog();

  // Traer ÚNICAMENTE los productos que pertenecen a ESTA categoría
  const categoryProducts = products
    .filter((p) => p.categoryId === category.id)
    .map((p) => ({
      id: p.id,
      name: p.name,
      slug: p.slug,
      categoryId: p.categoryId,
      categoryName: p.categoryName,
      categorySlug: p.categorySlug,
      brandName: p.brandName,
      imageUrl: p.r2Key ? publicUrlFor(p.r2Key) : null,
    }));

  const bgImg = categoryImageFor(category.slug);

  return (
    <div>
      {/* ══ HERO BANNER CATEGORÍA ══ */}
      <div
        className="relative overflow-hidden py-16 sm:py-20"
        style={{ background: "linear-gradient(135deg, #1a0000 0%, #6b0000 50%, #e4231b 100%)" }}
      >
        <Image
          src={bgImg}
          alt=""
          fill
          priority
          className="object-cover opacity-20"
          sizes="100vw"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
        
        <div className="relative mx-auto max-w-6xl px-6 text-center text-white">
          <Link
            href="/catalogo"
            className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-white/70 hover:text-white transition mb-3"
          >
            ← Volver a todo el catálogo
          </Link>
          <h1
            className="text-4xl font-black uppercase tracking-tight sm:text-5xl md:text-6xl"
            style={{ fontFamily: "var(--font-display)", textShadow: "0 2px 16px rgba(0,0,0,0.4)" }}
          >
            {category.name}
          </h1>
          <p className="mx-auto mt-2 max-w-md text-sm text-white/80">
            {categoryProducts.length} producto{categoryProducts.length !== 1 ? "s" : ""} disponible{categoryProducts.length !== 1 ? "s" : ""} en tienda
          </p>
        </div>
      </div>

      {/* ══ CONTENIDO: Catálogo con barra lateral unificada y SOLO los productos de esta categoría ══ */}
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <CatalogFilter
          products={categoryProducts}
          categories={allCategories}
          currentCategorySlug={category.slug}
          totalProductCount={products.length}
        />
      </div>
    </div>
  );
}