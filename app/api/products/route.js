import { json } from '@/lib/security';
import { getCatalogProducts } from '@/lib/productStore';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Katalog publik (sudah digabung dengan hasil edit admin).
 * Hanya memuat data yang memang tampil di toko — tidak ada data admin.
 */
export async function GET() {
  try {
    const products = await getCatalogProducts();
    const safeProducts = products.map((product) => ({
      id: product.id,
      slug: product.slug,
      name: product.name,
      category: product.category,
      subcategory: product.subcategory,
      price: product.price,
      unit: product.unit,
      farmer: product.farmer,
      location: product.location,
      region: product.region,
      description: product.description,
      stock: product.stock,
      image: product.image,
      imageAlt: product.imageAlt,
      featured: Boolean(product.featured),
      rating: product.rating,
      reviewCount: product.reviewCount,
      minOrder: product.minOrder,
      isActive: true,
    }));

    return json({ success: true, products: safeProducts });
  } catch (err) {
    console.error('GET /api/products error:', err.message);
    return json({ error: 'Gagal memuat katalog.' }, 500);
  }
}
