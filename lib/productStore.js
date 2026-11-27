import { execute } from './db';
import { products as baseProducts } from '@/data/products/index';

/**
 * Sumber katalog otoritatif untuk server.
 *
 * Katalog dasar tetap berasal dari data statis (agar gambar/kategori/seed aman),
 * lalu ditimpa (override) oleh data hasil edit admin di tabel product_overrides.
 * Produk yang dinonaktifkan admin tidak akan tampil di toko maupun checkout.
 */

function toOverride(row) {
  return {
    productId: Number(row.product_id),
    name: String(row.name),
    price: Number(row.price),
    stock: Number(row.stock),
    description: String(row.description),
    image: String(row.image),
    unit: String(row.unit),
    farmer: String(row.farmer),
    featured: Number(row.featured) === 1,
    isActive: Number(row.is_active) === 1,
    updatedAt: row.updated_at || null,
  };
}

export async function getProductOverrides() {
  const map = new Map();
  try {
    const [rows] = await execute(
      `SELECT product_id, name, price, stock, description, image, unit, farmer, featured, is_active, updated_at
       FROM product_overrides`
    );
    for (const row of rows || []) {
      const override = toOverride(row);
      map.set(override.productId, override);
    }
  } catch (err) {
    // Bila tabel belum dimigrasi, katalog statis tetap dipakai.
    if (process.env.NODE_ENV !== 'production') {
      console.error('Product override warning:', err.message);
    }
  }
  return map;
}

function applyOverride(product, override) {
  if (!override) return { ...product, isActive: true, isOverridden: false };
  return {
    ...product,
    name: override.name,
    price: override.price,
    stock: override.stock,
    description: override.description,
    image: override.image,
    unit: override.unit,
    farmer: override.farmer,
    featured: override.featured,
    isActive: override.isActive,
    isOverridden: true,
    updatedAt: override.updatedAt,
  };
}

/**
 * @param {{ includeInactive?: boolean }} options
 * @returns {Promise<Array>} katalog gabungan yang aman ditampilkan
 */
export async function getCatalogProducts({ includeInactive = false } = {}) {
  const overrides = await getProductOverrides();
  const result = [];

  for (const base of baseProducts) {
    const override = overrides.get(Number(base.id));
    const merged = applyOverride(base, override);
    if (!includeInactive && !merged.isActive) continue;
    result.push(merged);
  }

  return result;
}

export async function getCatalogProductById(id) {
  const numericId = Number(id);
  if (!Number.isInteger(numericId) || numericId <= 0) return null;

  const base = baseProducts.find((product) => Number(product.id) === numericId);
  if (!base) return null;

  const overrides = await getProductOverrides();
  const merged = applyOverride(base, overrides.get(numericId));
  return merged.isActive ? merged : null;
}

/**
 * Untuk halaman admin: ambil produk gabungan APA ADANYA (termasuk yang nonaktif)
 * beserta penanda apakah sudah pernah diubah dari katalog dasar.
 */
export async function getProductForAdmin(id) {
  const numericId = Number(id);
  if (!Number.isInteger(numericId) || numericId <= 0) return null;

  const base = baseProducts.find((product) => Number(product.id) === numericId);
  if (!base) return null;

  const overrides = await getProductOverrides();
  const override = overrides.get(numericId) || null;
  const merged = applyOverride(base, override);
  return { ...merged, isOverridden: Boolean(override), updatedAt: override?.updatedAt || null };
}

/** Untuk validasi server: produk boleh dipakai meskipun sedang nonaktif? */
export async function isProductOrderable(id) {
  const numericId = Number(id);
  if (!Number.isInteger(numericId) || numericId <= 0) return false;

  const base = baseProducts.find((product) => Number(product.id) === numericId);
  if (!base) return false;

  const overrides = await getProductOverrides();
  const override = overrides.get(numericId);
  return !override || override.isActive;
}

/** Daftar ID produk dasar yang valid (mencegah menulis override untuk ID palsu). */
export const BASE_PRODUCT_IDS = new Set(baseProducts.map((product) => Number(product.id)));
