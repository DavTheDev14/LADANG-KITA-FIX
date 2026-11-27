'use client';

import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { products as staticProducts } from '@/data/products/index';

/**
 * Menyediakan katalog terkini ke komponen client (keranjang, wishlist).
 * Data awal memakai katalog statis agar render pertama cepat, lalu
 * disegarkan dari /api/products agar perubahan admin langsung terlihat.
 */
const CatalogContext = createContext(null);

export function CatalogProvider({ children }) {
  const [products, setProducts] = useState(staticProducts);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetch('/api/products', { cache: 'no-store', credentials: 'same-origin' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active) return;
        if (data && data.success && Array.isArray(data.products) && data.products.length > 0) {
          setProducts(data.products);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const byId = useMemo(() => {
    const map = new Map();
    for (const product of products) map.set(String(product.id), product);
    return map;
  }, [products]);

  const value = useMemo(
    () => ({
      products,
      loading,
      getProduct: (id) => byId.get(String(id)) || null,
    }),
    [products, loading, byId]
  );

  return <CatalogContext.Provider value={value}>{children}</CatalogContext.Provider>;
}

export function useCatalog() {
  const ctx = useContext(CatalogContext);
  if (!ctx) throw new Error('useCatalog harus dipakai di dalam CatalogProvider');
  return ctx;
}
