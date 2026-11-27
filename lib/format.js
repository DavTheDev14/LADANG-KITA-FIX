/**
 * Utilitas format tampilan (Bahasa Indonesia).
 * Dipakai oleh halaman server maupun komponen client.
 */

const rupiah = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
});

const number = new Intl.NumberFormat('id-ID');

const dateTime = new Intl.DateTimeFormat('id-ID', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Asia/Jakarta',
});

const dateOnly = new Intl.DateTimeFormat('id-ID', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  timeZone: 'Asia/Jakarta',
});

const timeOnly = new Intl.DateTimeFormat('id-ID', {
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Asia/Jakarta',
});

/**
 * Database menyimpan DATETIME dalam UTC dan dibaca sebagai string
 * "YYYY-MM-DD HH:mm:ss". Ubah ke objek Date dengan penanda UTC.
 */
export function toDate(value) {
  if (!value) return null;
  if (value instanceof Date) return value;
  if (typeof value === 'number') return new Date(value);
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return null;
    if (/^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}:\d{2}/.test(trimmed)) {
      const iso = trimmed.replace(' ', 'T');
      return new Date(iso.endsWith('Z') ? iso : `${iso}Z`);
    }
    return new Date(trimmed);
  }
  return null;
}

export function formatRupiah(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return 'Rp0';
  return rupiah.format(num);
}

export function formatNumber(value) {
  const num = Number(value);
  return Number.isFinite(num) ? number.format(num) : '0';
}

export function formatDateTime(value) {
  const d = toDate(value);
  if (!d || Number.isNaN(d.getTime())) return '-';
  return `${dateTime.format(d)} WIB`;
}

export function formatDate(value) {
  const d = toDate(value);
  if (!d || Number.isNaN(d.getTime())) return '-';
  return dateOnly.format(d);
}

export function formatTime(value) {
  const d = toDate(value);
  if (!d || Number.isNaN(d.getTime())) return '-';
  return `${timeOnly.format(d)} WIB`;
}

export function formatRelative(value) {
  const d = toDate(value);
  if (!d || Number.isNaN(d.getTime())) return '-';
  const diff = Date.now() - d.getTime();
  if (diff < 60 * 1000) return 'baru saja';
  const minutes = Math.floor(diff / (60 * 1000));
  if (minutes < 60) return `${minutes} menit lalu`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} jam lalu`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days} hari lalu`;
  return formatDate(d);
}

export function shortAgent(ua, max = 48) {
  if (!ua) return '-';
  const text = String(ua);
  if (text.length <= max) return text;
  return `${text.slice(0, max - 1)}…`;
}

/** Ringkas user agent menjadi nama browser + sistem operasi. */
export function describeAgent(ua) {
  if (!ua) return 'Tidak diketahui';
  const text = String(ua);
  let browser = 'Browser lain';
  if (/Edg\//.test(text)) browser = 'Microsoft Edge';
  else if (/OPR\/|Opera/.test(text)) browser = 'Opera';
  else if (/Chrome\//.test(text)) browser = 'Chrome';
  else if (/Firefox\//.test(text)) browser = 'Firefox';
  else if (/Safari\//.test(text)) browser = 'Safari';
  else if (/curl\//i.test(text)) browser = 'curl';

  let os = '';
  if (/Windows/.test(text)) os = 'Windows';
  else if (/Android/.test(text)) os = 'Android';
  else if (/iPhone|iPad|iOS/.test(text)) os = 'iOS';
  else if (/Mac OS X|Macintosh/.test(text)) os = 'macOS';
  else if (/Linux/.test(text)) os = 'Linux';

  return os ? `${browser} · ${os}` : browser;
}
