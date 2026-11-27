import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  AlertTriangle,
  CheckCircle2,
  Clock3,
  Globe2,
  KeyRound,
  Package,
  ReceiptText,
  ShieldCheck,
  Star,
  Users,
} from 'lucide-react';
import { execute } from '@/lib/db';
import { getAdminUser } from '@/lib/admin';
import {
  EmptyState,
  IpChip,
  SectionCard,
  StatCard,
  StatusBadge,
  formatDateTime,
  formatNumber,
  formatRelative,
  formatRupiah,
} from '@/components/admin/ui';
import UserEditForm from '@/components/admin/UserEditForm';

export const dynamic = 'force-dynamic';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const ERROR_MESSAGES = {
  forbidden: 'Sesi admin tidak valid. Silakan masuk ulang.',
  not_found: 'Akun tidak ditemukan atau sudah dihapus.',
  invalid_name: 'Nama harus 2–80 karakter.',
  invalid_email: 'Alamat email tidak valid (maksimal 191 karakter).',
  invalid_phone: 'Nomor telepon tidak valid. Gunakan format Indonesia.',
  invalid_address: 'Alamat terlalu panjang (maksimal 300 karakter).',
  invalid_role: 'Peran tidak dikenal.',
  self_role: 'Peran sendiri tidak bisa diubah.',
  self_delete: 'Akun sendiri tidak bisa dihapus.',
  last_admin: 'Admin terakhir tidak bisa diturunkan atau dihapus.',
  email_taken: 'Email sudah dipakai akun lain.',
  password_mismatch: 'Password baru dan ulangannya tidak sama.',
  weak_password: 'Password harus 8–72 karakter, mengandung huruf dan angka.',
  same_password: 'Password baru harus berbeda dari password lama.',
  db_error: 'Gagal menyimpan perubahan. Coba lagi.',
};

export async function generateMetadata({ params }) {
  const { id } = await params;
  return { title: `Detail Pengguna #${String(id).slice(0, 8)}` };
}

export default async function AdminUserDetailPage({ params, searchParams }) {
  const { id } = await params;
  const userId = String(id || '');
  if (!UUID_RE.test(userId)) notFound();

  const admin = await getAdminUser();
  if (!admin) notFound();

  let user = null;
  let stats = { orders: 0, spent: 0, reviews: 0, wishlist: 0, sessions: 0 };
  let orders = [];
  let activities = [];
  let securityEvents = [];
  let adminCount = 1;

  try {
    const [userRows] = await execute(
      'SELECT id, name, email, phone, address, role, created_at, deleted_at FROM users WHERE id = ? LIMIT 1',
      [userId]
    );
    user = userRows && userRows.length > 0 ? userRows[0] : null;

    const [statsRows] = await execute(
      `SELECT
         (SELECT COUNT(*) FROM orders WHERE user_id = ?) AS orders,
         (SELECT COALESCE(SUM(subtotal), 0) FROM orders WHERE user_id = ? AND status = 'paid') AS spent,
         (SELECT COUNT(*) FROM reviews WHERE user_id = ?) AS reviews,
         (SELECT COUNT(*) FROM wishlists WHERE user_id = ?) AS wishlist,
         (SELECT COUNT(*) FROM sessions WHERE user_id = ? AND expires_at > UTC_TIMESTAMP()) AS sessions`,
      [userId, userId, userId, userId, userId]
    );
    stats = { ...stats, ...(statsRows[0] || {}) };

    const [orderRows] = await execute(
      'SELECT order_id, subtotal, status, created_at FROM orders WHERE user_id = ? ORDER BY created_at DESC LIMIT 8',
      [userId]
    );
    orders = orderRows || [];

    const [activityRows] = await execute(
      'SELECT action, description, ip, created_at FROM activity_logs WHERE user_id = ? ORDER BY created_at DESC LIMIT 8',
      [userId]
    );
    activities = activityRows || [];

    const [eventRows] = await execute(
      "SELECT type, detail, ip, created_at FROM security_events WHERE user_id = ? ORDER BY created_at DESC LIMIT 5",
      [userId]
    );
    securityEvents = eventRows || [];

    const [adminRows] = await execute(
      "SELECT COUNT(*) AS total FROM users WHERE role = 'admin' AND deleted_at IS NULL"
    );
    adminCount = Number(adminRows[0]?.total) || 0;
  } catch (err) {
    console.error('Admin user detail error:', err.message);
  }

  if (!user) notFound();

  const query = (await searchParams) || {};
  const errorCode = typeof query.error === 'string' ? query.error : '';
  const errorMessage = ERROR_MESSAGES[errorCode] || (errorCode ? 'Permintaan tidak valid.' : '');
  const saved = query.saved === '1';
  const isDeleted = Boolean(user.deleted_at);
  const isSelf = user.id === admin.id;
  const isLastAdmin = user.role === 'admin' && adminCount <= 1;

  return (
    <div className="space-y-5">
      {saved ? (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-[12px] font-medium text-emerald-800">
          <CheckCircle2 size={16} /> Data akun berhasil disimpan.
        </div>
      ) : null}
      {errorMessage ? (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-[12px] font-medium text-rose-800">
          <AlertTriangle size={16} /> {errorMessage}
        </div>
      ) : null}
      {isDeleted ? (
        <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[12px] text-amber-800">
          <AlertTriangle size={16} className="mt-0.5 shrink-0" />
          <p>
            Akun ini telah dihapus pada {formatDateTime(user.deleted_at)}. Data pribadi sudah dianonimisasi
            dan sesi dicabut. Detail berikut hanya untuk audit dan tidak dapat diubah lagi.
          </p>
        </div>
      ) : null}

      {isDeleted ? (
        <SectionCard title="Profil akun (arsip)" description="Data yang tersimpan setelah anonimisasi">
          <dl className="grid gap-4 sm:grid-cols-2">
            <div><dt className="text-[10px] uppercase tracking-wider text-[#9aa595]">Nama</dt><dd className="mt-1 text-[12px] font-semibold text-[#2f4a3a]">{user.name}</dd></div>
            <div><dt className="text-[10px] uppercase tracking-wider text-[#9aa595]">Email</dt><dd className="mt-1 font-mono text-[12px] text-[#2f4a3a]">{user.email}</dd></div>
            <div><dt className="text-[10px] uppercase tracking-wider text-[#9aa595]">Telepon</dt><dd className="mt-1 text-[12px] text-[#2f4a3a]">—</dd></div>
            <div><dt className="text-[10px] uppercase tracking-wider text-[#9aa595]">Alamat</dt><dd className="mt-1 text-[12px] text-[#2f4a3a]">—</dd></div>
            <div><dt className="text-[10px] uppercase tracking-wider text-[#9aa595]">Peran</dt><dd className="mt-1 text-[12px] text-[#2f4a3a]">{user.role}</dd></div>
            <div><dt className="text-[10px] uppercase tracking-wider text-[#9aa595]">Daftar</dt><dd className="mt-1 text-[12px] text-[#2f4a3a]">{formatDateTime(user.created_at)}</dd></div>
          </dl>
        </SectionCard>
      ) : (
        <UserEditForm user={user} isSelf={isSelf} isLastAdmin={isLastAdmin} />
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard label="Pesanan" value={formatNumber(stats.orders)} icon={ReceiptText} tone="sky" />
        <StatCard label="Belanja dibayar" value={formatRupiah(stats.spent)} icon={Package} tone="green" />
        <StatCard label="Ulasan" value={formatNumber(stats.reviews)} icon={Star} tone="amber" />
        <StatCard label="Wishlist" value={formatNumber(stats.wishlist)} icon={Globe2} tone="violet" />
        <StatCard label="Sesi aktif" value={formatNumber(stats.sessions)} icon={KeyRound} tone="rose" />
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <SectionCard title="Pesanan terakhir" description="Maksimal 8 pesanan terbaru" bodyClassName="p-0">
          {orders.length === 0 ? (
            <EmptyState title="Belum ada pesanan" icon={ReceiptText} />
          ) : (
            <div className="divide-y divide-[#f2f4ec]">
              {orders.map((order) => (
                <div key={order.order_id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3">
                  <div className="min-w-0">
                    <Link
                      href={`/admin/transaksi?q=${encodeURIComponent(order.order_id)}`}
                      className="font-mono text-[11px] font-semibold text-[#2f4a3a] hover:underline"
                    >
                      {order.order_id}
                    </Link>
                    <p className="mt-0.5 text-[10px] text-[#9aa595]">{formatDateTime(order.created_at)}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[12px] font-semibold text-[#2f4a3a]">{formatRupiah(order.subtotal)}</span>
                    <StatusBadge status={order.status} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </SectionCard>

        <SectionCard title="Aktivitas terakhir" description="Maksimal 8 aktivitas terbaru" bodyClassName="p-0">
          {activities.length === 0 ? (
            <EmptyState title="Belum ada aktivitas" icon={Clock3} />
          ) : (
            <div className="divide-y divide-[#f2f4ec]">
              {activities.map((item, index) => (
                <div key={`${item.created_at}-${index}`} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3">
                  <div className="min-w-0">
                    <p className="text-[12px] font-semibold text-[#2f4a3a]">{item.description || item.action}</p>
                    <p className="mt-0.5 text-[10px] text-[#9aa595]">{formatRelative(item.created_at)} · {formatDateTime(item.created_at)}</p>
                  </div>
                  {item.ip ? <IpChip ip={item.ip} /> : null}
                </div>
              ))}
            </div>
          )}
        </SectionCard>

        <SectionCard title="Kejadian keamanan" description="Login gagal, throttle, dan peristiwa terkait" bodyClassName="p-0">
          {securityEvents.length === 0 ? (
            <EmptyState title="Tidak ada kejadian" icon={ShieldCheck} />
          ) : (
            <div className="divide-y divide-[#f2f4ec]">
              {securityEvents.map((event) => (
                <div key={event.created_at + event.type} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3">
                  <div className="min-w-0">
                    <p className="text-[12px] font-semibold text-[#2f4a3a]">{event.type}</p>
                    <p className="mt-0.5 text-[10px] text-[#9aa595]">{event.detail || '-'} · {formatDateTime(event.created_at)}</p>
                  </div>
                  {event.ip ? <IpChip ip={event.ip} /> : null}
                </div>
              ))}
            </div>
          )}
        </SectionCard>

        <SectionCard title="Informasi akun" description="Identitas dan masa berlaku data">
          <dl className="space-y-3 text-[12px]">
            <div className="flex justify-between gap-3"><dt className="text-[#8b958a]">ID pengguna</dt><dd className="truncate font-mono text-[11px] text-[#2f4a3a]">{user.id}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-[#8b958a]">Peran</dt><dd className="font-semibold text-[#2f4a3a]">{user.role === 'admin' ? 'Admin' : 'Pengguna'}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-[#8b958a]">Terdaftar</dt><dd className="text-[#2f4a3a]">{formatDateTime(user.created_at)}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-[#8b958a]">Status</dt><dd className={isDeleted ? 'font-semibold text-rose-600' : 'font-semibold text-emerald-700'}>{isDeleted ? 'Dihapus' : 'Aktif'}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-[#8b958a]">Total admin aktif</dt><dd className="flex items-center gap-1 font-semibold text-[#2f4a3a]"><Users size={12} /> {formatNumber(adminCount)}</dd></div>
          </dl>
        </SectionCard>
      </div>
    </div>
  );
}
