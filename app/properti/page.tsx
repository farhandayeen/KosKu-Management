'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import { Building2, MapPin, Plus, UserCheck } from 'lucide-react';
import { useKosKu } from '@/components/KosKuProvider';
import { PageHeader } from '@/components/ui/PageHeader';
import { ModalDialog } from '@/components/ui/ModalDialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { FIELD_LIMITS } from '@/lib/types';

import mentengImg from '@/src/assets/images/kos_menteng_residence_1796567038668.jpg';
import kemangImg from '@/src/assets/images/kos_kemang_paviliun_1796567039663.jpg';
import dagoImg from '@/src/assets/images/kos_dago_asri_1796567040741.jpg';

const PROPERTY_IMAGES = {
  menteng: mentengImg,
  kemang: kemangImg,
  dago: dagoImg,
};

export default function PropertiPage() {
  const { properties, rooms, addProperty, updateProperty, removeProperty, showToast } = useKosKu();
  const [modalOpen, setModalOpen] = useState(false);
  const [editId,setEditId]=useState('');

  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [totalRooms, setTotalRooms] = useState('10');
  const [guardName, setGuardName] = useState('');
  const [guardPhone, setGuardPhone] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !address.trim() || !city.trim() || !guardName.trim() || !guardPhone.trim()) {
      return;
    }
    setSubmitting(true);
    try {
      const fields = {
        name: name.trim(),
        address: address.trim(),
        city: city.trim(),
        totalRooms: Math.max(1, Math.min(500, Number(totalRooms) || 1)),
        guardName: guardName.trim(),
        guardPhone: guardPhone.trim(),
      };
      if(editId) await updateProperty(editId,fields); else await addProperty(fields);
      setName('');
      setAddress('');
      setCity('');
      setTotalRooms('10');
      setGuardName('');
      setGuardPhone('');
      setModalOpen(false);
    } catch(err) { showToast(err instanceof Error && !err.message.startsWith('{')?err.message:'Gagal menyimpan properti.','error'); } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Properti Rumah Kos"
        description="Kelola seluruh cabang properti kos, kapasitas unit, serta penanggung jawab penjaga lapangan."
        actions={
          <button
            type="button"
            onClick={() => {setEditId('');setName('');setAddress('');setCity('');setTotalRooms('10');setGuardName('');setGuardPhone('');setModalOpen(true);}}
            className="inline-flex items-center gap-2 h-10 px-4 text-sm font-semibold text-white bg-[#0B1E3B] hover:bg-blue-900 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>Tambah Properti</span>
          </button>
        }
      />

      {properties.length === 0 ? (
        <EmptyState
          icon={Building2}
          title="Belum Ada Properti Terdaftar"
          description="Tambahkan rumah kos pertama Anda untuk mulai mengatur unit kamar, penghuni, dan penagihan otomatis."
          action={
            <button
              type="button"
              onClick={() => {setEditId('');setName('');setAddress('');setCity('');setTotalRooms('10');setGuardName('');setGuardPhone('');setModalOpen(true);}}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#0B1E3B] hover:bg-blue-900 rounded-lg"
            >
              <Plus className="w-4 h-4" />
              <span>Tambah Properti Pertama</span>
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {properties.map((prop, index) => {
            const propRooms = rooms.filter((r) => r.propertyId === prop.id);
            const occupied = propRooms.filter((r) => r.status === 'terisi').length;
            const totalUnits = Math.max(propRooms.length, prop.totalRooms);
            const occupancyPct =
              propRooms.length > 0
                ? Math.round((occupied / propRooms.length) * 100)
                : 0;
            const imgAsset = prop.imageKey
              ? PROPERTY_IMAGES[prop.imageKey]
              : index % 3 === 0
              ? mentengImg
              : index % 3 === 1
              ? kemangImg
              : dagoImg;

            return (
              <article
                key={prop.id}
                className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col"
              >
                <div className="relative h-48 w-full bg-slate-100 overflow-hidden">
                  <Image
                    src={imgAsset}
                    alt={prop.name}
                    fill
                    referrerPolicy="no-referrer"
                    className="object-cover"
                  />
                  <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-slate-950/75 via-slate-950/30 to-transparent" />
                  <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between text-white">
                    <span className="text-xs font-medium">{prop.city}</span>
                    <span className="text-xs font-mono tabular-nums font-semibold">
                      Hunian {occupancyPct}%
                    </span>
                  </div>
                </div>

                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-1.5">
                    <h2 className="text-base font-semibold text-slate-900">{prop.name}</h2>
                    <p className="text-xs text-slate-500 flex items-start gap-1.5 leading-relaxed">
                      <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                      <span>{prop.address}</span>
                    </p>
                  </div>

                  <div className="pt-4 border-t border-slate-100 grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <p className="text-slate-500">Kapasitas Terdaftar</p>
                      <p className="font-mono tabular-nums font-semibold text-slate-900 mt-0.5">
                        {occupied} terisi / {totalUnits} unit
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-500 flex items-center gap-1">
                        <UserCheck className="w-3 h-3 text-slate-400" />
                        <span>Penjaga Kos</span>
                      </p>
                      <p className="font-medium text-slate-900 mt-0.5 truncate">
                        {prop.guardName}
                      </p>
                      <p className="font-mono text-[11px] text-slate-500">
                        {prop.guardPhone}
                      </p>
                    </div>
                  </div>
                </div>
                <div className="px-5 pb-4 flex gap-4"><button type="button" className="text-blue-900 underline" onClick={()=>{setEditId(prop.id);setName(prop.name);setAddress(prop.address);setCity(prop.city);setTotalRooms(String(prop.totalRooms));setGuardName(prop.guardName);setGuardPhone(prop.guardPhone);setModalOpen(true);}}>Edit Properti</button><button type="button" className="text-red-700 underline" onClick={async()=>{if(!window.confirm('Hapus properti ini?'))return;try{await removeProperty(prop.id);}catch(e){showToast(e instanceof Error?e.message:'Gagal menghapus properti','error');}}}>Hapus</button></div>
              </article>
            );
          })}
        </div>
      )}

      <ModalDialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editId ? "Edit Properti" : "Tambah Properti Kos Baru"}
        subtitle="Lengkapi informasi lokasi dan penjaga yang bertugas di properti ini."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Nama Properti Kos
            </label>
            <input
              type="text"
              required
              maxLength={FIELD_LIMITS.NAME_MAX}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: Kos Tebet Barat Residence"
              className="w-full h-10 px-3 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-900"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Kota / Kabupaten
              </label>
              <input
                type="text"
                required
                maxLength={FIELD_LIMITS.CITY_MAX}
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Contoh: Jakarta Selatan"
                className="w-full h-10 px-3 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Jumlah Unit Kamar
              </label>
              <input
                type="number"
                required
                min={1}
                max={500}
                value={totalRooms}
                onChange={(e) => setTotalRooms(e.target.value)}
                className="w-full h-10 px-3 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-900"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Alamat Lengkap
            </label>
            <input
              type="text"
              required
              maxLength={FIELD_LIMITS.ADDRESS_MAX}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Jl. Tebet Barat Dalam Raya No. 24"
              className="w-full h-10 px-3 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-900"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Nama Penjaga Kos
              </label>
              <input
                type="text"
                required
                maxLength={80}
                value={guardName}
                onChange={(e) => setGuardName(e.target.value)}
                placeholder="Pak Slamet"
                className="w-full h-10 px-3 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                No. WhatsApp Penjaga
              </label>
              <input
                type="tel"
                required
                maxLength={FIELD_LIMITS.PHONE_MAX}
                value={guardPhone}
                onChange={(e) => setGuardPhone(e.target.value)}
                placeholder="081234567890"
                className="w-full h-10 px-3 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-900"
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
              type="submit"
              disabled={submitting}
              className="h-10 px-5 text-sm font-semibold text-white bg-[#0B1E3B] hover:bg-blue-900 rounded-lg disabled:opacity-60"
            >
              {submitting ? 'Menyimpan...' : 'Simpan Properti'}
            </button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
