import { redirect } from 'next/navigation';
import Link from 'next/link';
import { ShieldAlert } from 'lucide-react';
import { getAdminUser } from '@/lib/admin';
import { getCurrentUser } from '@/lib/session';
import AdminShell from '@/components/admin/AdminShell';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Dasbor Admin',
  robots: { index: false, follow: false },
};

export default async function AdminLayout({ children }) {
  const currentUser = await getCurrentUser();

  if (!currentUser) {
    redirect('/login?next=/admin');
  }

  const admin = await getAdminUser();

  if (!admin) {
    return (
      <div className="fixed inset-0 z-[80] grid place-items-center bg-[#f3f5ef] p-5">
        <div className="w-full max-w-md rounded-2xl border border-[#e4e8dc] bg-white p-7 text-center shadow-xl">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-rose-50 text-rose-500">
            <ShieldAlert size={26} />
          </span>
          <h1 className="mt-4 text-xl font-bold text-[#173b2d]">Akses ditolak</h1>
          <p className="mt-2 text-[12px] leading-relaxed text-[#7c8a7d]">
            Akun <strong className="text-[#3d5447]">{currentUser.email}</strong> tidak memiliki peran admin. Hubungi
            pemilik toko bila Anda seharusnya dapat mengakses dasbor.
          </p>
          <div className="mt-5 flex justify-center gap-2">
            <Link
              href="/"
              className="inline-flex h-10 items-center rounded-xl bg-[#1c4a36] px-4 text-[12px] font-semibold text-white transition hover:bg-[#2a6048]"
            >
              Kembali ke toko
            </Link>
            <Link
              href="/login"
              className="inline-flex h-10 items-center rounded-xl border border-[#e0e6d7] bg-white px-4 text-[12px] font-semibold text-[#5c6d5e] transition hover:bg-[#f5f8ef]"
            >
              Ganti akun
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return <AdminShell admin={{ name: admin.name, email: admin.email }}>{children}</AdminShell>;
}
