import Link from 'next/link';
import {
  Activity,
  Ban,
  CheckCircle2,
  CreditCard,
  Eye,
  Globe2,
  Heart,
  HeartOff,
  KeyRound,
  LogIn,
  LogOut,
  PackageCheck,
  ShieldAlert,
  ShoppingCart,
  Star,
  Trash2,
  Truck,
  UserPlus,
  Settings2,
  Clock3,
} from 'lucide-react';

export { formatRupiah, formatNumber, formatDateTime, formatDate, formatTime, formatRelative, describeAgent, shortAgent } from '@/lib/format';

export function cn(...classes) {
  return classes.filter(Boolean).join(' ');
}

/* ------------------------------- Status -------------------------------- */

export const STATUS_META = {
  pending: {
    label: 'Menunggu bayar',
    className: 'bg-amber-50 text-amber-700 ring-amber-200',
    dot: 'bg-amber-500',
  },
  paid: {
    label: 'Dibayar',
    className: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
    dot: 'bg-emerald-500',
  },
  failed: {
    label: 'Gagal',
    className: 'bg-rose-50 text-rose-700 ring-rose-200',
    dot: 'bg-rose-500',
  },
  shipped: {
    label: 'Dikirim',
    className: 'bg-sky-50 text-sky-700 ring-sky-200',
    dot: 'bg-sky-500',
  },
  completed: {
    label: 'Selesai',
    className: 'bg-teal-50 text-teal-700 ring-teal-200',
    dot: 'bg-teal-500',
  },
  cancelled: {
    label: 'Dibatalkan',
    className: 'bg-slate-100 text-slate-600 ring-slate-200',
    dot: 'bg-slate-400',
  },
};

export function StatusBadge({ status }) {
  const meta = STATUS_META[status] || {
    label: status || 'Tidak diketahui',
    className: 'bg-slate-100 text-slate-600 ring-slate-200',
    dot: 'bg-slate-400',
  };
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ring-inset',
        meta.className
      )}
    >
      <span className={cn('h-1.5 w-1.5 rounded-full', meta.dot)} />
      {meta.label}
    </span>
  );
}

/* ------------------------------- Aksi ---------------------------------- */

export const ACTION_META = {
  page_view: { label: 'Membuka halaman', icon: Eye, tone: 'bg-slate-100 text-slate-600' },
  login: { label: 'Masuk', icon: LogIn, tone: 'bg-emerald-50 text-emerald-600' },
  logout: { label: 'Keluar', icon: LogOut, tone: 'bg-slate-100 text-slate-500' },
  register: { label: 'Daftar akun', icon: UserPlus, tone: 'bg-violet-50 text-violet-600' },
  checkout: { label: 'Checkout', icon: ShoppingCart, tone: 'bg-amber-50 text-amber-600' },
  payment_update: { label: 'Pembayaran', icon: CreditCard, tone: 'bg-emerald-50 text-emerald-600' },
  review_save: { label: 'Ulasan', icon: Star, tone: 'bg-amber-50 text-amber-600' },
  review_delete: { label: 'Hapus ulasan', icon: Trash2, tone: 'bg-rose-50 text-rose-600' },
  wishlist_add: { label: 'Tambah wishlist', icon: Heart, tone: 'bg-rose-50 text-rose-600' },
  wishlist_remove: { label: 'Hapus wishlist', icon: HeartOff, tone: 'bg-slate-100 text-slate-500' },
  admin_order_status: { label: 'Ubah status pesanan', icon: Settings2, tone: 'bg-sky-50 text-sky-600' },
  product_update: { label: 'Ubah produk', icon: PackageCheck, tone: 'bg-violet-50 text-violet-600' },
  product_reset: { label: 'Reset produk', icon: PackageCheck, tone: 'bg-amber-50 text-amber-600' },
  admin_user_update: { label: 'Ubah akun', icon: Settings2, tone: 'bg-sky-50 text-sky-600' },
  admin_user_delete: { label: 'Hapus akun', icon: Trash2, tone: 'bg-rose-50 text-rose-600' },
  password_reset: { label: 'Reset password', icon: KeyRound, tone: 'bg-violet-50 text-violet-600' },
};

export function ActionBadge({ action }) {
  const meta = ACTION_META[action] || {
    label: action || 'Aktivitas',
    icon: Activity,
    tone: 'bg-slate-100 text-slate-600',
  };
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold',
        meta.tone
      )}
    >
      <meta.icon size={12} />
      {meta.label}
    </span>
  );
}

export const SECURITY_META = {
  login_failed: { label: 'Login gagal', className: 'bg-amber-50 text-amber-700 ring-amber-200' },
  login_throttled: { label: 'Dibatasi (throttle)', className: 'bg-orange-50 text-orange-700 ring-orange-200' },
  csrf_blocked: { label: 'CSRF diblokir', className: 'bg-rose-50 text-rose-700 ring-rose-200' },
  register_throttled: { label: 'Registrasi dibatasi', className: 'bg-orange-50 text-orange-700 ring-orange-200' },
  webhook_invalid_signature: { label: 'Webhook palsu', className: 'bg-rose-50 text-rose-700 ring-rose-200' },
  payment_mismatch: { label: 'Nominal tidak cocok', className: 'bg-rose-50 text-rose-700 ring-rose-200' },
  checkout_created: { label: 'Checkout dibuat', className: 'bg-sky-50 text-sky-700 ring-sky-200' },
  login_success: { label: 'Login sukses', className: 'bg-emerald-50 text-emerald-700 ring-emerald-200' },
  register: { label: 'Registrasi', className: 'bg-violet-50 text-violet-700 ring-violet-200' },
  user_deleted: { label: 'Akun dihapus', className: 'bg-rose-50 text-rose-700 ring-rose-200' },
};

export function SecurityBadge({ type }) {
  const meta = SECURITY_META[type] || {
    label: type || 'Kejadian',
    className: 'bg-slate-100 text-slate-600 ring-slate-200',
  };
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ring-inset',
        meta.className
      )}
    >
      <ShieldAlert size={12} />
      {meta.label}
    </span>
  );
}

/* ----------------------------- Komponen --------------------------------- */

const TONES = {
  green: 'from-emerald-500 to-teal-600',
  amber: 'from-amber-400 to-orange-500',
  violet: 'from-violet-500 to-purple-600',
  sky: 'from-sky-500 to-blue-600',
  rose: 'from-rose-500 to-red-600',
  slate: 'from-slate-500 to-slate-700',
};

export function StatCard({ label, value, hint, icon: Icon, tone = 'green' }) {
  return (
    <div className="group relative overflow-hidden rounded-2xl border border-[#e4e8dc] bg-white p-5 shadow-[0_1px_2px_rgba(16,43,32,0.04)] transition hover:-translate-y-0.5 hover:shadow-[0_12px_30px_rgba(16,43,32,0.08)]">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-[11px] font-semibold uppercase tracking-[0.12em] text-[#8b958a]">
            {label}
          </p>
          <p className="mt-2 truncate text-2xl font-bold tracking-tight text-[#173b2d]">{value}</p>
          {hint ? <p className="mt-1 text-[11px] text-[#8b958a]">{hint}</p> : null}
        </div>
        {Icon ? (
          <span
            className={cn(
              'grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-gradient-to-br text-white shadow-sm',
              TONES[tone] || TONES.green
            )}
          >
            <Icon size={19} />
          </span>
        ) : null}
      </div>
    </div>
  );
}

export function SectionCard({ title, description, action, children, className, bodyClassName }) {
  return (
    <section
      className={cn(
        'overflow-hidden rounded-2xl border border-[#e4e8dc] bg-white shadow-[0_1px_2px_rgba(16,43,32,0.04)]',
        className
      )}
    >
      {(title || action) && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#eef0e8] px-5 py-4">
          <div>
            {title ? <h2 className="text-sm font-bold text-[#173b2d]">{title}</h2> : null}
            {description ? <p className="mt-0.5 text-[11px] text-[#8b958a]">{description}</p> : null}
          </div>
          {action}
        </div>
      )}
      <div className={cn('p-5', bodyClassName)}>{children}</div>
    </section>
  );
}

export function EmptyState({ title = 'Belum ada data', description, icon: Icon = Clock3 }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 py-12 text-center">
      <span className="grid h-12 w-12 place-items-center rounded-2xl bg-[#f2f5ec] text-[#7f9a68]">
        <Icon size={22} />
      </span>
      <p className="text-sm font-semibold text-[#3d5447]">{title}</p>
      {description ? <p className="max-w-sm text-[11px] text-[#8b958a]">{description}</p> : null}
    </div>
  );
}

export function IpChip({ ip }) {
  const value = ip || '-';
  return (
    <span className="inline-flex max-w-full items-center gap-1.5 rounded-lg bg-[#f3f6ee] px-2 py-1 font-mono text-[11px] text-[#3f5a49] ring-1 ring-inset ring-[#e2e8d7]">
      <Globe2 size={11} className="shrink-0 text-[#89a172]" />
      <span className="truncate">{value}</span>
    </span>
  );
}

export function Pagination({ page, totalPages, makeHref }) {
  if (totalPages <= 1) return null;

  const pages = [];
  const start = Math.max(1, page - 2);
  const end = Math.min(totalPages, page + 2);
  for (let i = start; i <= end; i += 1) pages.push(i);

  const base =
    'inline-flex h-9 min-w-9 items-center justify-center rounded-lg px-3 text-xs font-semibold transition';

  return (
    <nav className="flex flex-wrap items-center justify-center gap-1.5" aria-label="Navigasi halaman">
      <Link
        href={makeHref(Math.max(1, page - 1))}
        aria-disabled={page === 1}
        className={cn(
          base,
          'border border-[#e2e6da] bg-white text-[#4c6354] hover:bg-[#f4f7ef]',
          page === 1 && 'pointer-events-none opacity-40'
        )}
      >
        Sebelumnya
      </Link>
      {start > 1 ? (
        <>
          <Link href={makeHref(1)} className={cn(base, 'border border-[#e2e6da] bg-white text-[#4c6354] hover:bg-[#f4f7ef]')}>
            1
          </Link>
          {start > 2 ? <span className="px-1 text-xs text-[#9aa595]">…</span> : null}
        </>
      ) : null}
      {pages.map((p) => (
        <Link
          key={p}
          href={makeHref(p)}
          aria-current={p === page ? 'page' : undefined}
          className={cn(
            base,
            p === page
              ? 'bg-[#1c4a36] text-white shadow-sm'
              : 'border border-[#e2e6da] bg-white text-[#4c6354] hover:bg-[#f4f7ef]'
          )}
        >
          {p}
        </Link>
      ))}
      {end < totalPages ? (
        <>
          {end < totalPages - 1 ? <span className="px-1 text-xs text-[#9aa595]">…</span> : null}
          <Link
            href={makeHref(totalPages)}
            className={cn(base, 'border border-[#e2e6da] bg-white text-[#4c6354] hover:bg-[#f4f7ef]')}
          >
            {totalPages}
          </Link>
        </>
      ) : null}
      <Link
        href={makeHref(Math.min(totalPages, page + 1))}
        aria-disabled={page === totalPages}
        className={cn(
          base,
          'border border-[#e2e6da] bg-white text-[#4c6354] hover:bg-[#f4f7ef]',
          page === totalPages && 'pointer-events-none opacity-40'
        )}
      >
        Berikutnya
      </Link>
    </nav>
  );
}

export function TimelineDot({ tone = 'bg-emerald-500' }) {
  return <span className={cn('mt-1.5 h-2 w-2 shrink-0 rounded-full ring-4 ring-white', tone)} />;
}

export const ORDER_STATUS_OPTIONS = [
  { value: 'pending', label: 'Menunggu pembayaran' },
  { value: 'paid', label: 'Dibayar' },
  { value: 'shipped', label: 'Dikirim' },
  { value: 'completed', label: 'Selesai' },
  { value: 'failed', label: 'Gagal' },
  { value: 'cancelled', label: 'Dibatalkan' },
];

export const ICONS = {
  PackageCheck,
  Truck,
  CheckCircle2,
  Ban,
};
