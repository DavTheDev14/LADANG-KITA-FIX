'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';

/**
 * Mencatat kunjungan halaman (log aktivitas + IP) satu kali per
 * path per sesi tab. Tidak berjalan di area /admin dan /api.
 */
export default function ActivityTracker() {
  const pathname = usePathname();

  useEffect(() => {
    if (!pathname) return;
    if (pathname.startsWith('/admin') || pathname.startsWith('/api')) return;

    const key = `lk_track:${pathname}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, '1');
    } catch {
      // Storage bisa diblokir; tetap catat sekali per perubahan path.
    }

    let payload;
    try {
      payload = JSON.stringify({ path: pathname });
    } catch {
      return;
    }

    try {
      if (typeof navigator !== 'undefined' && navigator.sendBeacon) {
        const blob = new Blob([payload], { type: 'application/json' });
        navigator.sendBeacon('/api/activity', blob);
      } else {
        fetch('/api/activity', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          body: payload,
          keepalive: true,
        }).catch(() => {});
      }
    } catch {
      // Pelacakan aktivitas tidak boleh mengganggu halaman.
    }
  }, [pathname]);

  return null;
}
