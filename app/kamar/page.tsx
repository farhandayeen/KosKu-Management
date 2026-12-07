'use client';

import React, { useMemo, useState } from 'react';
import { BedDouble, Plus, Search } from 'lucide-react';
import { useKosKu } from '@/components/KosKuProvider';
import { PageHeader } from '@/components/ui/PageHeader';
import { StatusText } from '@/components/ui/StatusText';
import { ModalDialog } from '@/components/ui/ModalDialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { formatRupiah } from '@/lib/format';
import { FIELD_LIMITS, RoomStatus, RoomType } from '@/lib/types';

export default function KamarPage() {
  const { properties, rooms, tenants, addRoom, updateRoomStatus, updateRoom, removeRoom, showToast } = useKosKu();
  const [propertyFilter, setPropertyFilter] = useState('semua');
  const [statusFilter, setStatusFilter] = useState<'semua' | RoomStatus>('semua');
  const [searchQuery, setSearchQuery] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editId, setEditId] = useState('');
  const [busy, setBusy] = useState(false);

  const [propertyId, setPropertyId] = useState(properties[0]?.id || '');
  const [roomNumber, setRoomNumber] = useState('');
  const [floor, setFloor] = useState('1');
  const [roomType, setRoomType] = useState<RoomType>('VIP AC');
  const [monthlyPrice, setMonthlyPrice] = useState('2500000');
  const [facilities, setFacilities] = useState('AC, Kamar Mandi Dalam, WiFi, Lemari');

  const filteredRooms = useMemo(() => {
    return rooms.filter((r) => {
      if (propertyFilter !== 'semua' && r.propertyId !== propertyFilter) return false;
      if (statusFilter !== 'semua' && r.status !== statusFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const prop = properties.find((p) => p.id === r.propertyId);
        const matchRoom = r.roomNumber.toLowerCase().includes(q);
        const matchType = r.type.toLowerCase().includes(q);
        const matchProp = prop?.name.toLowerCase().includes(q) ?? false;
        if (!matchRoom && !matchType && !matchProp) return false;
      }
      return true;
    });
  }, [rooms, propertyFilter, statusFilter, searchQuery, properties]);

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetPropId = propertyId || properties[0]?.id;
    if (!targetPropId || !roomNumber.trim()) return;
    if (busy) return;
    setBusy(true);
    try {
    const fields = {
      roomNumber: roomNumber.trim(),
      floor: Math.max(1, Math.min(50, Number(floor) || 1)),
      type: roomType,
      monthlyPrice: Math.max(100000, Number(monthlyPrice) || 1500000),
      facilities: facilities.trim(),
    };
    if (editId) await updateRoom(editId, fields);
    else await addRoom({...fields, propertyId: targetPropId, status:'kosong'});
    } catch (err) { showToast(err instanceof Error && !err.message.startsWith('{') ? err.message : 'Gagal menyimpan kamar. Periksa data dan koneksi.', 'error'); return; } finally { setBusy(false); }
    setRoomNumber('');
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Manajemen Kamar"
        description="Atur tarif sewa, tipe unit, fasilitas, serta status ketersediaan kamar pada tiap properti."
        actions={
          <button
            type="button"
            onClick={() => {
              setEditId(''); setRoomNumber(''); setFloor('1'); setRoomType('VIP AC'); setMonthlyPrice('2500000'); setFacilities('');
              if (!propertyId && properties[0]) setPropertyId(properties[0].id);
              setModalOpen(true);
            }}
            disabled={properties.length === 0}
            className="inline-flex items-center gap-2 h-10 px-4 text-sm font-semibold text-white bg-[#0B1E3B] hover:bg-blue-900 rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>Tambah Kamar</span>
          </button>
        }
      />

      {/* Filter Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg w-fit overflow-x-auto">
          {(
            [
              { value: 'semua', label: 'Semua' },
              { value: 'terisi', label: 'Terisi' },
              { value: 'kosong', label: 'Kosong' },
              { value: 'perbaikan', label: 'Perbaikan' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.value}
              type="button"
              onClick={() => setStatusFilter(tab.value)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                statusFilter === tab.value
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nomor atau tipe kamar..."
              className="h-10 pl-9 pr-3 text-sm bg-white border border-slate-200 rounded-lg w-full sm:w-56 focus:outline-none focus:ring-2 focus:ring-blue-900"
            />
          </div>
          <select
            value={propertyFilter}
            onChange={(e) => setPropertyFilter(e.target.value)}
            aria-label="Filter properti kamar"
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
      </div>

      {filteredRooms.length === 0 ? (
        <EmptyState
          icon={BedDouble}
          title="Tidak Ada Kamar Ditemukan"
          description="Sesuaikan filter pencarian atau tambahkan unit kamar baru pada properti kos Anda."
        />
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-6">Kamar</th>
                  <th className="py-3 px-4">Properti</th>
                  <th className="py-3 px-4">Tipe & Lantai</th>
                  <th className="py-3 px-4">Penghuni Saat Ini</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Tarif / Bulan</th>
                  <th className="py-3 px-6 text-right">Ubah Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredRooms.map((room) => {
                  const prop = properties.find((p) => p.id === room.propertyId);
                  const occupant = tenants.find(
                    (t) => t.roomId === room.id && t.status === 'aktif'
                  );
                  return (
                    <tr key={room.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3.5 px-6 whitespace-nowrap">
                        <div className="font-mono font-semibold text-slate-900">
                          {room.roomNumber}
                        </div>
                        <div className="text-xs text-slate-500 max-w-[200px] truncate">
                          {room.facilities}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-slate-700 whitespace-nowrap">
                        {prop?.name || '-'}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-600 whitespace-nowrap">
                        {room.type} · Lantai {room.floor}
                      </td>
                      <td className="py-3.5 px-4 text-sm text-slate-800 whitespace-nowrap">
                        {occupant ? (
                          occupant.fullName
                        ) : (
                          <span className="text-slate-400">Belum ada penghuni</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {room.status === 'terisi' ? (
                          <StatusText label="Terisi" tone="success" />
                        ) : room.status === 'kosong' ? (
                          <StatusText label="Kosong" tone="neutral" />
                        ) : (
                          <StatusText label="Perbaikan" tone="warning" />
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                        {formatRupiah(room.monthlyPrice)}
                      </td>
                      <td className="py-3.5 px-6 text-right whitespace-nowrap">
                        <button type="button" className="mr-2 text-blue-900 underline" onClick={()=>{setEditId(room.id);setPropertyId(room.propertyId);setRoomNumber(room.roomNumber);setFloor(String(room.floor));setRoomType(room.type);setMonthlyPrice(String(room.monthlyPrice));setFacilities(room.facilities || '');setModalOpen(true);}}>Edit</button>
                        <button type="button" className="mr-2 text-red-700 underline" onClick={async()=>{if(!window.confirm('Hapus kamar ini?'))return;try{await removeRoom(room.id);}catch(e){showToast(e instanceof Error?e.message:'Gagal menghapus kamar','error');}}}>Hapus</button>
                        <select
                          aria-label={`Status kamar ${room.roomNumber}`}
                          value={room.status}
                          onChange={(e) =>
                            updateRoomStatus(room.id, e.target.value as RoomStatus)
                          }
                          className="h-8 px-2.5 text-xs border border-slate-200 rounded-md bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-900"
                        >
                          <option value="terisi">Terisi</option>
                          <option value="kosong">Kosong</option>
                          <option value="perbaikan">Perbaikan</option>
                        </select>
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
        title={editId ? "Edit Kamar" : "Tambah Unit Kamar Baru"}
        subtitle="Tambahkan unit kamar baru beserta tarif sewa bulanan."
      >
        <form onSubmit={handleCreateRoom} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Pilih Properti
            </label>
            <select
              required
              disabled={Boolean(editId)}
              value={propertyId || properties[0]?.id || ''}
              onChange={(e) => setPropertyId(e.target.value)}
              className="w-full h-10 px-3 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-900"
            >
              {properties.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                No. Kamar
              </label>
              <input
                type="text"
                required
                maxLength={FIELD_LIMITS.ROOM_NUMBER_MAX}
                value={roomNumber}
                onChange={(e) => setRoomNumber(e.target.value)}
                placeholder="M-303"
                className="w-full h-10 px-3 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Lantai
              </label>
              <input
                type="number"
                required
                min={1}
                max={50}
                value={floor}
                onChange={(e) => setFloor(e.target.value)}
                className="w-full h-10 px-3 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Tipe Kamar
              </label>
              <select
                value={roomType}
                onChange={(e) => setRoomType(e.target.value as RoomType)}
                className="w-full h-10 px-3 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-900"
              >
                <option value="Reguler">Reguler</option>
                <option value="VIP AC">VIP AC</option>
                <option value="Paviliun">Paviliun</option>
                <option value="Eksekutif">Eksekutif</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Harga Sewa per Bulan (Rp)
            </label>
            <input
              type="number"
              required
              min={100000}
              step={50000}
              value={monthlyPrice}
              onChange={(e) => setMonthlyPrice(e.target.value)}
              className="w-full h-10 px-3 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-900"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Fasilitas Kamar
            </label>
            <input
              type="text"
              maxLength={FIELD_LIMITS.FACILITIES_MAX}
              value={facilities}
              onChange={(e) => setFacilities(e.target.value)}
              className="w-full h-10 px-3 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-900"
            />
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
              Simpan Kamar
            </button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
