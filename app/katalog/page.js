import ProductCatalog from '@/components/ProductCatalog';
import { getCatalogProducts } from '@/lib/productStore';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Katalog Hasil Panen',
  description: 'Cari sayur, buah, beras, rempah, dan bumbu langsung dari petani lokal.',
};

export default async function CatalogPage({ searchParams }) {
  const params = (await searchParams) || {};
  const items = await getCatalogProducts();

  return (
    <main className="page-main content-width">
      <div className="page-intro"><div className="eyebrow"><span /> KATALOG LADANG KITA</div><h1>Belanja hasil panen</h1><p>Temukan bahan segar pilihan untuk menemani masakan di rumah.</p></div>
      <ProductCatalog initialCategory={params.kategori || 'semua'} items={items} />
    </main>
  );
}
