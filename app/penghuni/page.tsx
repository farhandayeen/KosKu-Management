'use client';

import React, { useMemo, useState } from 'react';
import { Phone, Plus, Search, Users } from 'lucide-react';
import { useKosKu } from '@/components/KosKuProvider';
import { PageHeader } from '@/components/ui/PageHeader';
import { StatusText } from '@/components/ui/StatusText';
import { ModalDialog } from '@/components/ui/ModalDialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { buildWhatsappHref, formatTanggalIndo } from '@/lib/format';
import { FIELD_LIMITS } from '@/lib/types';

export default function PenghuniPage() {
  const { properties, rooms, tenants, addTenant, updateTenant, removeTenant, deactivateTenant, showToast } = useKosKu();
  const [propertyFilter, setPropertyFilter] = useState('semua');
  const [searchQuery, setSearchQuery] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editId, setEditId] = useState('');
  const [busy, setBusy] = useState(false);
  const [deactivating,setDeactivating]=useState('');

  const availableRooms = useMemo(
    () => rooms.filter((r) => r.status === 'kosong'),
    [rooms]
  );

  const [selectedRoomId, setSelectedRoomId] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [nikLast4, setNikLast4] = useState('');
  const [occupation, setOccupation] = useState('');
  const [emergencyContact, setEmergencyContact] = useState('');
  const [moveInDate, setMoveInDate] = useState('2026-12-06');

  const filteredTenants = useMemo(() => {
    return tenants.filter((t) => {
      if (propertyFilter !== 'semua' && t.propertyId !== propertyFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        if (
          !t.fullName.toLowerCase().includes(q) &&
          !t.phone.toLowerCase().includes(q) &&
          !t.occupation.toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [tenants, propertyFilter, searchQuery]);

  const handleCreateTenant = async (e: React.FormEvent) => {
    e.preventDefault();
    const room = rooms.find((r) => r.id === (selectedRoomId || availableRooms[0]?.id));
    if (!room || !fullName.trim() || !phone.trim() || !/^\d{4}$/.test(nikLast4)) return;

    if (busy) return;
    setBusy(true);
    try {
    const fields = {
      fullName: fullName.trim(),
      phone: phone.trim(),
      nikLast4,
      occupation: occupation.trim() || 'Karyawan Swasta',
      emergencyContact: emergencyContact.trim() || '-',
      moveInDate,
    };
    if(editId) await updateTenant(editId,fields);
    else await addTenant({...fields,propertyId:room.propertyId,roomId:room.id,status:'aktif'});
    } catch(err) { showToast(err instanceof Error && !err.message.startsWith('{') ? err.message : 'Gagal menyimpan penghuni. Periksa data dan koneksi.','error'); return; } finally {setBusy(false);}

    setFullName('');
    setPhone('');
    setNikLast4('');
    setOccupation('');
    setEmergencyContact('');
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Daftar Penghuni"
        description="Kelola data identitas penghuni aktif, nomor WhatsApp, kontak darurat, dan riwayat tanggal masuk."
        actions={
          <button
            type="button"
            onClick={() => {
              setEditId(''); setFullName('');setPhone('');setNikLast4('');setOccupation('');setEmergencyContact('');setSelectedRoomId(availableRooms[0]?.id || '');
              if (!selectedRoomId && availableRooms[0]) {
                setSelectedRoomId(availableRooms[0].id);
              }
              setModalOpen(true);
            }}
            disabled={availableRooms.length === 0}
            className="inline-flex items-center gap-2 h-10 px-4 text-sm font-semibold text-white bg-[#0B1E3B] hover:bg-blue-900 rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>Tambah Penghuni</span>
          </button>
        }
      />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari nama, telepon, atau pekerjaan..."
            className="h-10 pl-9 pr-3 text-sm bg-white border border-slate-200 rounded-lg w-full sm:w-72 focus:outline-none focus:ring-2 focus:ring-blue-900"
          />
        </div>
        <select
          value={propertyFilter}
          onChange={(e) => setPropertyFilter(e.target.value)}
          aria-label="Filter properti penghuni"
          className="h-10 px-3 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-900"
        >
          <option value="semua">Semua Properti</option>
          {properties.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </div>

      {filteredTenants.length === 0 ? (
        <EmptyState
          icon={Users}
          title="Belum Ada Penghuni Sesuai Filter"
          description="Daftarkan penghuni baru untuk menempati kamar kosong yang tersedia."
        />
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-6">Nama Penghuni</th>
                  <th className="py-3 px-4">Properti & Kamar</th>
                  <th className="py-3 px-4">Telepon / WhatsApp</th>
                  <th className="py-3 px-4">NIK (4 Digit)</th>
                  <th className="py-3 px-4">Tanggal Masuk</th>
                  <th className="py-3 px-4">Kontak Darurat</th>
                  <th className="py-3 px-6 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredTenants.map((tenant) => {
                  const prop = properties.find((p) => p.id === tenant.propertyId);
                  const room = rooms.find((r) => r.id === tenant.roomId);
                  return (
                    <tr key={tenant.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3.5 px-6 whitespace-nowrap">
                        <div className="font-semibold text-slate-900">{tenant.fullName}</div>
                        <div className="text-xs text-slate-500">{tenant.occupation}</div>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-700 whitespace-nowrap">
                        {prop?.name || '-'} · Kamar {room?.roomNumber || '-'}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <a
                          href={buildWhatsappHref(
                            tenant.phone,
                            `Halo Kak ${tenant.fullName}, pesan dari pengelola ${prop?.name || 'KosKu'}.`
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 font-mono text-xs text-blue-900 hover:underline"
                        >
                          <Phone className="w-3.5 h-3.5 text-slate-400" />
                          <span>{tenant.phone}</span>
                        </a>
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs text-slate-600 whitespace-nowrap">
                        •••• {tenant.nikLast4}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs text-slate-600 whitespace-nowrap">
                        {formatTanggalIndo(tenant.moveInDate)}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-600 whitespace-nowrap">
                        {tenant.emergencyContact}
                      </td>
                      <td className="py-3.5 px-6 text-right whitespace-nowrap">
                        <button type="button" className="mr-2 text-blue-900 underline" onClick={()=>{setEditId(tenant.id);setSelectedRoomId(tenant.roomId);setFullName(tenant.fullName);setPhone(tenant.phone);setNikLast4(tenant.nikLast4);setOccupation(tenant.occupation || '');setEmergencyContact(tenant.emergencyContact || '');setMoveInDate(tenant.moveInDate);setModalOpen(true);}}>Edit</button>
                        {tenant.status==='aktif' && <button type="button" disabled={Boolean(deactivating)} className="mr-2 text-amber-800 underline disabled:opacity-50" onClick={async()=>{if(!window.confirm('Tandai penghuni keluar dan akhiri kontrak aktif? Riwayat pembayaran tetap disimpan.'))return;setDeactivating(tenant.id);try{await deactivateTenant(tenant.id);}catch(e){showToast(e instanceof Error?e.message:'Gagal menonaktifkan penghuni','error');}finally{setDeactivating('');}}}>{deactivating===tenant.id?'Memproses...':'Nonaktifkan'}</button>}
                        <button type="button" disabled={tenant.status==='aktif' || Boolean(deactivating)} className="mr-2 text-red-700 underline disabled:opacity-40" onClick={async()=>{if(!window.confirm('Hapus penghuni ini?'))return;try{await removeTenant(tenant.id);}catch(e){showToast(e instanceof Error?e.message:'Gagal menghapus penghuni','error');}}}>Hapus</button>
                        <StatusText
                          label={tenant.status === 'aktif' ? 'Aktif' : 'Keluar'}
                          tone={tenant.status === 'aktif' ? 'success' : 'neutral'}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <ModalDialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editId ? "Edit Penghuni" : "Daftarkan Penghuni Baru"}
        subtitle="Pilih unit kamar kosong dan isi data penghuni untuk pencatatan resmi."
      >
        <form onSubmit={handleCreateTenant} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Pilih Kamar
            </label>
            <select
              required
              disabled={Boolean(editId)}
              value={selectedRoomId || availableRooms[0]?.id || ''}
              onChange={(e) => setSelectedRoomId(e.target.value)}
              className="w-full h-10 px-3 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-900"
            >
              {(editId ? rooms.filter(r=>r.id===selectedRoomId) : availableRooms).map((r) => {
                const prop = properties.find((p) => p.id === r.propertyId);
                return (
                  <option key={r.id} value={r.id}>
                    {prop?.name} — Kamar {r.roomNumber} ({r.status})
                  </option>
                );
              })}
            </select>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Nama Lengkap (Sesuai KTP)
              </label>
              <input
                type="text"
                required
                maxLength={FIELD_LIMITS.NAME_MAX}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Dewi Sartika"
                className="w-full h-10 px-3 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                4 Digit Terakhir NIK
              </label>
              <input
                type="text"
                required
                maxLength={4}
                pattern="[0-9]{4}"
                value={nikLast4}
                onChange={(e) => setNikLast4(e.target.value.replace(/\D/g, '').slice(0, 4))}
                placeholder="4821"
                className="w-full h-10 px-3 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-900"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                No. WhatsApp Aktif
              </label>
              <input
                type="tel"
                required
                maxLength={FIELD_LIMITS.PHONE_MAX}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="081290001122"
                className="w-full h-10 px-3 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Tanggal Masuk
              </label>
              <input
                type="date"
                required
                value={moveInDate}
                onChange={(e) => setMoveInDate(e.target.value)}
                className="w-full h-10 px-3 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-900"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Pekerjaan / Kampus
              </label>
              <input
                type="text"
                maxLength={80}
                value={occupation}
                onChange={(e) => setOccupation(e.target.value)}
                placeholder="Staff Audit / Mahasiswa UI"
                className="w-full h-10 px-3 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Kontak Darurat Keluarga
              </label>
              <input
                type="text"
                maxLength={120}
                value={emergencyContact}
                onChange={(e) => setEmergencyContact(e.target.value)}
                placeholder="Ibu Ani (081233445566)"
                className="w-full h-10 px-3 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-900"
              />
            </div>
          </div>

          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="h-10 px-4 text-sm font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit" disabled={busy}
              className="h-10 px-5 text-sm font-semibold text-white bg-[#0B1E3B] hover:bg-blue-900 rounded-lg"
            >
              Daftarkan Penghuni
            </button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
