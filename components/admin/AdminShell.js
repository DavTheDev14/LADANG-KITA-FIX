'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Activity,
  ChevronRight,
  ExternalLink,
  Globe2,
  LayoutDashboard,
  Leaf,
  LogOut,
  Menu,
  Package,
  ReceiptText,
  ShieldAlert,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '@/data/data/context/AuthContext';

const NAV = [
  {
    section: 'Utama',
    items: [
      { href: '/admin', label: 'Ringkasan', icon: LayoutDashboard, exact: true },
      { href: '/admin/produk', label: 'Produk', icon: Package },
      { href: '/admin/transaksi', label: 'Log Transaksi', icon: ReceiptText },
      { href: '/admin/aktivitas', label: 'Log Aktivitas', icon: Activity },
    ],
  },
  {
    section: 'Keamanan',
    items: [
      { href: '/admin/ip', label: 'Log Alamat IP', icon: Globe2 },
      { href: '/admin/keamanan', label: 'Log Keamanan', icon: ShieldAlert },
      { href: '/admin/pengguna', label: 'Pengguna', icon: Users },
    ],
  },
];

function isActive(pathname, href, exact) {
  if (exact) return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

function pageTitle(pathname) {
  for (const group of NAV) {
    for (const item of group.items) {
      if (isActive(pathname, item.href, item.exact)) return item.label;
    }
  }
  return 'Dasbor Admin';
}

export default function AdminShell({ admin, children }) {
  const pathname = usePathname() || '/admin';
  const router = useRouter();
  const { logout } = useAuth();
  const [open, setOpen] = useState(false);

  const handleLogout = async () => {
    try {
      await logout();
    } finally {
      router.push('/login');
    }
  };

  const initial = (admin?.name || 'A').trim().charAt(0).toUpperCase();

  const sidebar = (
    <div className="flex h-full flex-col bg-gradient-to-b from-[#0e3326] via-[#133d2c] to-[#0c2a20] text-white">
      <div className="flex h-16 items-center justify-between gap-2 border-b border-white/10 px-5">
        <Link href="/admin" className="flex items-center gap-2.5" onClick={() => setOpen(false)}>
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-[#b9d48a] text-[#123a2a] shadow-sm">
            <Leaf size={19} />
          </span>
          <span className="leading-tight">
            <span className="block text-[15px] font-bold tracking-tight">Ladang Kita</span>
            <span className="block text-[10px] font-medium uppercase tracking-[0.18em] text-[#9ec48a]">
              Admin Panel
            </span>
          </span>
        </Link>
        <button
          type="button"
          className="grid h-8 w-8 place-items-center rounded-lg text-white/70 hover:bg-white/10 lg:hidden"
          onClick={() => setOpen(false)}
          aria-label="Tutup menu"
        >
          <X size={17} />
        </button>
      </div>

      <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-5">
        {NAV.map((group) => (
          <div key={group.section}>
            <p className="px-3 pb-2 text-[10px] font-bold uppercase tracking-[0.16em] text-white/35">
              {group.section}
            </p>
            <ul className="space-y-1">
              {group.items.map((item) => {
                const active = isActive(pathname, item.href, item.exact);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={() => setOpen(false)}
                      className={[
                        'group flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-medium transition',
                        active
                          ? 'bg-[#b9d48a] text-[#103527] shadow-sm'
                          : 'text-white/70 hover:bg-white/10 hover:text-white',
                      ].join(' ')}
                    >
                      <item.icon size={17} className={active ? 'text-[#103527]' : 'text-[#9ec48a]'} />
                      <span className="flex-1">{item.label}</span>
                      {active ? <ChevronRight size={14} /> : null}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="space-y-3 border-t border-white/10 p-4">
        <Link
          href="/"
          className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-[11px] font-medium text-white/60 transition hover:text-white"
        >
          <ExternalLink size={13} /> Lihat toko
        </Link>
        <div className="rounded-xl bg-white/10 p-3">
          <div className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-full bg-[#b9d48a] text-sm font-bold text-[#103527]">
              {initial}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[12px] font-semibold text-white">{admin?.name || 'Admin'}</p>
              <p className="truncate text-[10px] text-white/50">{admin?.email || ''}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg bg-white/10 py-2 text-[11px] font-semibold text-white/80 transition hover:bg-white/20 hover:text-white"
          >
            <LogOut size={13} /> Keluar
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="fixed inset-0 z-[80] flex bg-[#f3f5ef] text-slate-800">
      <aside className="hidden w-[264px] shrink-0 lg:block">{sidebar}</aside>

      {open ? (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button
            type="button"
            className="absolute inset-0 bg-[#0b241b]/50 backdrop-blur-sm"
            onClick={() => setOpen(false)}
            aria-label="Tutup menu"
          />
          <div className="absolute inset-y-0 left-0 w-[276px] max-w-[86vw] shadow-2xl">{sidebar}</div>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="z-20 flex h-16 shrink-0 items-center gap-3 border-b border-[#e3e7da] bg-[#f8faf5]/95 px-4 backdrop-blur lg:px-8">
          <button
            type="button"
            className="grid h-9 w-9 place-items-center rounded-lg border border-[#e1e6d7] bg-white text-[#3d5447] lg:hidden"
            onClick={() => setOpen(true)}
            aria-label="Buka menu"
          >
            <Menu size={18} />
          </button>
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#93a08c]">
              Dasbor Admin
            </p>
            <h1 className="truncate text-[15px] font-bold text-[#173b2d]">{pageTitle(pathname)}</h1>
          </div>
          <div className="hidden items-center gap-2 rounded-full border border-[#dfe6d4] bg-white px-3 py-1.5 text-[11px] font-medium text-[#4a6353] sm:flex">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            Sesi aman
          </div>
          <Link
            href="/"
            className="hidden items-center gap-1.5 rounded-lg border border-[#dfe6d4] bg-white px-3 py-2 text-[11px] font-semibold text-[#3d5447] transition hover:bg-[#f2f6ea] sm:flex"
          >
            <ExternalLink size={13} /> Toko
          </Link>
          <span className="grid h-9 w-9 place-items-center rounded-full bg-[#1c4a36] text-xs font-bold text-white">
            {initial}
          </span>
        </header>

        <main className="min-h-0 flex-1 overflow-y-auto">
          <div className="mx-auto w-full max-w-[1400px] px-4 py-6 lg:px-8 lg:py-8">{children}</div>
        </main>
      </div>
    </div>
  );
}
