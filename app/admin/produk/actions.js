'use server';

import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { execute } from '@/lib/db';
import { getAdminUser } from '@/lib/admin';
import { logActivity } from '@/lib/activity';
import { clean } from '@/lib/security';
import { BASE_PRODUCT_IDS, getProductForAdmin } from '@/lib/productStore';

/**
 * Server Actions untuk manajemen produk oleh admin.
 *
 * Pertahanan berlapis:
 * - Setiap aksi memeriksa ulang peran admin di server (tidak percaya UI).
 * - ID produk harus termasuk katalog dasar (mencegah menulis baris liar).
 * - Semua input dibersihkan, dibatasi panjangnya, dan divalidasi tipenya.
 * - Query memakai parameter terikat (anti SQL injection).
 * - URL gambar dibatasi ke host tepercaya / path lokal yang aman (anti XSS & SSRF).
 * - Next.js Server Actions sudah memverifikasi Origin secara bawaan (anti CSRF).
 */

const IMAGE_HOSTS = new Set(['images.unsplash.com', 'images.pexels.com']);

function errorRedirect(id, code) {
  const target = id ? `/admin/produk/${id}` : '/admin/produk';
  redirect(`${target}?error=${encodeURIComponent(code)}`);
}

function parseBoolean(value) {
  return value === '1' || value === 'on' || value === 'true';
}

/**
 * Validasi URL/path gambar. Hanya HTTPS ke host yang diizinkan, atau
 * path lokal yang diawali satu '/' tanpa traversal.
 */
function validateImage(raw) {
  const value = String(raw || '').trim();
  if (!value || value.length > 500) return null;

  // Path lokal: /images/foo.jpg (bukan //evil, bukan .., bukan backslash)
  if (value.startsWith('/')) {
    if (value.startsWith('//') || value.includes('\\') || value.includes('..')) return null;
    if (!/^\/[A-Za-z0-9._\-/]+$/.test(value)) return null;
    return value;
  }

  try {
    const url = new URL(value);
    if (url.protocol !== 'https:') return null;
    if (!IMAGE_HOSTS.has(url.hostname)) return null;
    return url.toString();
  } catch {
    return null;
  }
}

function validateProduct(formData) {
  const name = clean(formData.get('name'), 100);
  const description = clean(formData.get('description'), 1000);
  const unit = clean(formData.get('unit'), 20);
  const farmer = clean(formData.get('farmer'), 100);
  const image = validateImage(formData.get('image'));

  const priceRaw = String(formData.get('price') || '').trim();
  const stockRaw = String(formData.get('stock') || '').trim();

  if (name.length < 2 || name.length > 100) return { error: 'invalid_name' };
  if (!/^\d{1,9}$/.test(priceRaw)) return { error: 'invalid_price' };
  const price = Number(priceRaw);
  if (!Number.isInteger(price) || price < 100 || price > 10000000) return { error: 'invalid_price' };

  if (!/^\d{1,6}$/.test(stockRaw)) return { error: 'invalid_stock' };
  const stock = Number(stockRaw);
  if (!Number.isInteger(stock) || stock < 0 || stock > 99999) return { error: 'invalid_stock' };

  if (description.length < 10 || description.length > 1000) return { error: 'invalid_description' };
  if (unit.length < 1 || unit.length > 20) return { error: 'invalid_unit' };
  if (farmer.length < 2 || farmer.length > 100) return { error: 'invalid_farmer' };
  if (!image) return { error: 'invalid_image' };

  return {
    value: {
      name,
      price,
      stock,
      description,
      unit,
      farmer,
      image,
      featured: parseBoolean(formData.get('featured')) ? 1 : 0,
      isActive: parseBoolean(formData.get('is_active')) ? 1 : 0,
    },
  };
}

export async function updateProduct(formData) {
  const admin = await getAdminUser();
  const productId = Number(formData.get('productId'));

  if (!admin) errorRedirect(null, 'forbidden');
  if (!Number.isInteger(productId) || !BASE_PRODUCT_IDS.has(productId)) {
    errorRedirect(null, 'not_found');
  }

  const parsed = validateProduct(formData);
  if (parsed.error) errorRedirect(productId, parsed.error);

  const { name, price, stock, description, unit, farmer, image, featured, isActive } = parsed.value;

  try {
    await execute(
      `INSERT INTO product_overrides
         (product_id, name, price, stock, description, image, unit, farmer, featured, is_active, updated_by, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, UTC_TIMESTAMP())
       ON DUPLICATE KEY UPDATE
         name = VALUES(name),
         price = VALUES(price),
         stock = VALUES(stock),
         description = VALUES(description),
         image = VALUES(image),
         unit = VALUES(unit),
         farmer = VALUES(farmer),
         featured = VALUES(featured),
         is_active = VALUES(is_active),
         updated_by = VALUES(updated_by),
         updated_at = UTC_TIMESTAMP()`,
      [productId, name, price, stock, description, image, unit, farmer, featured, isActive, admin.id]
    );

    const headerStore = await headers();
    await logActivity('product_update', {
      request: { headers: headerStore },
      userId: admin.id,
      description: `Produk #${productId} diperbarui (${name})`,
      path: `/admin/produk/${productId}`,
      method: 'POST',
    });
  } catch (err) {
    console.error('Gagal menyimpan produk:', err.message);
    errorRedirect(productId, 'db_error');
  }

  revalidatePath('/');
  revalidatePath('/katalog');
  revalidatePath(`/produk/${productId}`);
  revalidatePath('/admin/produk');
  revalidatePath('/api/products');
  redirect(`/admin/produk/${productId}?saved=1`);
}

export async function resetProduct(formData) {
  const admin = await getAdminUser();
  if (!admin) errorRedirect(null, 'forbidden');

  const productId = Number(formData.get('productId'));
  if (!Number.isInteger(productId) || !BASE_PRODUCT_IDS.has(productId)) {
    errorRedirect(null, 'not_found');
  }

  const product = await getProductForAdmin(productId);
  if (!product) errorRedirect(null, 'not_found');

  try {
    await execute('DELETE FROM product_overrides WHERE product_id = ?', [productId]);

    const headerStore = await headers();
    await logActivity('product_reset', {
      request: { headers: headerStore },
      userId: admin.id,
      description: `Produk #${productId} dikembalikan ke katalog dasar`,
      path: `/admin/produk/${productId}`,
      method: 'POST',
    });
  } catch (err) {
    console.error('Gagal mereset produk:', err.message);
    errorRedirect(productId, 'db_error');
  }

  revalidatePath('/');
  revalidatePath('/katalog');
  revalidatePath(`/produk/${productId}`);
  revalidatePath('/admin/produk');
  revalidatePath('/api/products');
  redirect(`/admin/produk/${productId}?reset=1`);
}
