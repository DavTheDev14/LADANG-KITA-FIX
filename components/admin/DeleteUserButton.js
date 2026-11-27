'use client';

import { useState } from 'react';
import { AlertTriangle, Trash2, X } from 'lucide-react';
import { deleteUser } from '@/app/admin/pengguna/actions';

export default function DeleteUserButton({ userId, disabled = false, compact = false }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const confirmed = text === 'HAPUS';

  if (disabled) {
    return (
      <button
        type="button"
        disabled
        title="Admin terakhir tidak bisa dihapus"
        className={[
          compact ? 'h-8 px-2.5 text-[11px]' : 'mt-3 h-10 w-full text-[12px]',
          'inline-flex cursor-not-allowed items-center justify-center gap-2 rounded-xl border border-[#e6e2d8] bg-[#f6f7f3] font-semibold text-[#9aa595]',
        ].join(' ')}
      >
        <Trash2 size={14} /> Hapus akun
      </button>
    );
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={[
          compact ? 'h-8 px-2.5 text-[11px]' : 'mt-3 h-10 w-full text-[12px]',
          'inline-flex items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 font-semibold text-rose-700 transition hover:bg-rose-100',
        ].join(' ')}
      >
        <Trash2 size={14} /> Hapus akun
      </button>
    );
  }

  return (
    <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50/60 p-3">
      <div className="flex items-start gap-2">
        <AlertTriangle size={15} className="mt-0.5 shrink-0 text-rose-600" />
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-bold text-rose-800">Konfirmasi penghapusan</p>
          <p className="mt-0.5 text-[10px] leading-relaxed text-rose-700">
            Akun akan dinonaktifkan permanen, sesi dicabut, dan data pribadi dianonimisasi.
            Ketik <strong>HAPUS</strong> untuk melanjutkan.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setOpen(false);
            setText('');
          }}
          className="text-rose-500 transition hover:text-rose-800"
          aria-label="Batal"
        >
          <X size={14} />
        </button>
      </div>
      <input
        type="text"
        value={text}
        onChange={(event) => setText(event.target.value)}
        placeholder="Ketik HAPUS"
        autoComplete="off"
        className="mt-2 h-9 w-full rounded-lg border border-rose-200 bg-white px-3 text-[12px] uppercase tracking-wider text-rose-800 outline-none focus:border-rose-400 focus:ring-2 focus:ring-rose-200"
      />
      <form
        action={deleteUser}
        onSubmit={(event) => {
          if (!confirmed) event.preventDefault();
        }}
      >
        <input type="hidden" name="userId" value={userId} />
        <button
          type="submit"
          disabled={!confirmed}
          className="mt-2 inline-flex h-9 w-full items-center justify-center gap-2 rounded-lg bg-rose-600 text-[11px] font-bold text-white transition hover:bg-rose-700 disabled:cursor-not-allowed disabled:bg-rose-300"
        >
          <Trash2 size={13} /> Ya, hapus akun
        </button>
      </form>
    </div>
  );
}
