'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, KeyRound, Save, ShieldCheck, Trash2 } from 'lucide-react';
import { deleteUser, updateUser } from '@/app/admin/pengguna/actions';
import DeleteUserButton from './DeleteUserButton';

const inputClass =
  'h-10 w-full rounded-xl border border-[#e0e6d7] bg-white px-3 text-[12px] text-[#2f4a3a] outline-none transition placeholder:text-[#aab4a4] focus:border-[#8fae6b] focus:ring-2 focus:ring-[#8fae6b]/15';
const labelClass = 'mb-1.5 block text-[11px] font-semibold text-[#5c6d5e]';
const hintClass = 'mt-1 text-[10px] text-[#9aa595]';

export default function UserEditForm({ user, isSelf, isLastAdmin }) {
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const roleLocked = isSelf || isLastAdmin;

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/admin/pengguna"
          className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#7c8a7d] transition hover:text-[#2f4a3a]"
        >
          <ArrowLeft size={13} /> Kembali ke daftar pengguna
        </Link>
        <h2 className="mt-2 text-2xl font-bold tracking-tight text-[#173b2d]">{user.name}</h2>
        <p className="mt-1 text-[12px] text-[#7c8a7d]">{user.email}</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <form id="user-form-fields" action={updateUser} className="contents">
          <input type="hidden" name="userId" value={user.id} />
          <section className="overflow-hidden rounded-2xl border border-[#e4e8dc] bg-white shadow-[0_1px_2px_rgba(16,43,32,0.04)]">
            <div className="border-b border-[#eef0e8] px-5 py-4">
              <h3 className="text-sm font-bold text-[#173b2d]">Data akun</h3>
              <p className="mt-0.5 text-[11px] text-[#8b958a]">
                Perubahan divalidasi ulang di server sebelum disimpan.
              </p>
            </div>

            <div className="grid gap-4 p-5 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className={labelClass} htmlFor="name">Nama lengkap</label>
                <input id="name" name="name" defaultValue={user.name} maxLength={80} required className={inputClass} />
                <p className={hintClass}>2–80 karakter.</p>
              </div>

              <div>
                <label className={labelClass} htmlFor="email">Email</label>
                <input id="email" name="email" type="email" defaultValue={user.email} maxLength={191} required className={inputClass} />
                <p className={hintClass}>Harus unik di antara akun aktif.</p>
              </div>

              <div>
                <label className={labelClass} htmlFor="phone">Nomor telepon</label>
                <input id="phone" name="phone" defaultValue={user.phone || ''} maxLength={20} className={inputClass} />
                <p className={hintClass}>Opsional. Format Indonesia, mis. 081234567890.</p>
              </div>

              <div className="sm:col-span-2">
                <label className={labelClass} htmlFor="address">Alamat</label>
                <textarea
                  id="address"
                  name="address"
                  defaultValue={user.address || ''}
                  rows={3}
                  maxLength={300}
                  className="w-full resize-y rounded-xl border border-[#e0e6d7] bg-white px-3 py-2.5 text-[12px] text-[#2f4a3a] outline-none transition placeholder:text-[#aab4a4] focus:border-[#8fae6b] focus:ring-2 focus:ring-[#8fae6b]/15"
                />
                <p className={hintClass}>Maksimal 300 karakter.</p>
              </div>

              <div className="sm:col-span-2">
                <label className={labelClass} htmlFor="role">Peran</label>
                <select
                  id="role"
                  name="role"
                  defaultValue={user.role}
                  disabled={roleLocked}
                  className="h-10 w-full rounded-xl border border-[#e0e6d7] bg-white px-3 text-[12px] text-[#3d5447] outline-none focus:border-[#8fae6b] disabled:cursor-not-allowed disabled:bg-[#f4f6f1]"
                >
                  <option value="user">Pengguna</option>
                  <option value="admin">Admin</option>
                </select>
                {roleLocked ? (
                  <p className={hintClass}>
                    {isSelf
                      ? 'Peran sendiri tidak bisa diubah di sini.'
                      : 'Admin terakhir tidak bisa diturunkan menjadi pengguna.'}
                  </p>
                ) : (
                  <p className={hintClass}>Admin memiliki akses penuh ke dasbor.</p>
                )}
                {roleLocked ? <input type="hidden" name="role" value={user.role} /> : null}
              </div>

              <div className="sm:col-span-2 border-t border-[#eef0e8] pt-4">
                <div className="mb-3 flex items-center gap-2">
                  <KeyRound size={15} className="text-[#7f9a68]" />
                  <h4 className="text-[12px] font-bold text-[#173b2d]">Ganti password (opsional)</h4>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className={labelClass} htmlFor="newPassword">Password baru</label>
                    <input
                      id="newPassword"
                      name="newPassword"
                      type="password"
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      autoComplete="new-password"
                      maxLength={72}
                      placeholder="Kosongkan jika tidak diubah"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass} htmlFor="confirmPassword">Ulangi password</label>
                    <input
                      id="confirmPassword"
                      name="confirmPassword"
                      type="password"
                      value={confirmPassword}
                      onChange={(event) => setConfirmPassword(event.target.value)}
                      autoComplete="new-password"
                      maxLength={72}
                      placeholder="Ulangi password baru"
                      className={inputClass}
                    />
                  </div>
                </div>
                <p className={hintClass}>
                  8–72 karakter, mengandung huruf dan angka, beda dari email serta password lama.
                  Seluruh sesi akun ini akan dicabut setelah password diganti.
                </p>
              </div>
            </div>
          </section>
        </form>

        <div className="space-y-6">
          <section className="rounded-2xl border border-[#e4e8dc] bg-white p-5 shadow-[0_1px_2px_rgba(16,43,32,0.04)]">
            <div className="flex items-start gap-2 rounded-xl bg-[#f2f7ea] p-3 text-[11px] text-[#4f7a3f]">
              <ShieldCheck size={15} className="mt-0.5 shrink-0" />
              <p>Hanya admin yang dapat mengubah data akun. Setiap perubahan tercatat di log aktivitas.</p>
            </div>
            <button
              type="submit"
              form="user-form-fields"
              className="mt-4 inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-[#1c4a36] text-[12px] font-semibold text-white transition hover:bg-[#2a6048]"
            >
              <Save size={15} /> Simpan perubahan
            </button>
            <Link
              href="/admin/pengguna"
              className="mt-2 inline-flex h-10 w-full items-center justify-center rounded-xl border border-[#e0e6d7] bg-white text-[12px] font-semibold text-[#5c6d5e] transition hover:bg-[#f5f8ef]"
            >
              Batal
            </Link>
          </section>

          {!isSelf ? (
            <section className="rounded-2xl border border-rose-200 bg-white p-5 shadow-[0_1px_2px_rgba(16,43,32,0.04)]">
              <h3 className="flex items-center gap-2 text-sm font-bold text-rose-700">
                <Trash2 size={15} /> Hapus akun
              </h3>
              <p className="mt-1 text-[11px] text-[#8b958a]">
                Akun dinonaktifkan dan data pribadinya dianonimisasi. Riwayat pesanan tetap tersimpan.
              </p>
              <DeleteUserButton userId={user.id} disabled={isLastAdmin} />
            </section>
          ) : null}
        </div>
      </div>
    </div>
  );
}
