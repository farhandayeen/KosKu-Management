'use client';

import React, { useState } from 'react';
import { Check, Info } from 'lucide-react';
import { useKosKu } from '@/components/KosKuProvider';
import { PageHeader } from '@/components/ui/PageHeader';
import { formatRupiah } from '@/lib/format';
import { BillingCycleOption, FIELD_LIMITS, PlanId } from '@/lib/types';

interface PlanTier {
  id: PlanId;
  name: string;
  audience: string;
  monthlyPrice: number;
  annualMonthlyPrice: number;
  propertyLimit: string;
  roomLimit: string;
  features: string[];
}

const PLAN_TIERS: PlanTier[] = [
  {
    id: 'starter',
    name: 'Starter',
    audience: 'Untuk pemilik 1 rumah kos rintisan',
    monthlyPrice: 0,
    annualMonthlyPrice: 0,
    propertyLimit: 'Maksimal 1 properti',
    roomLimit: 'Hingga 10 kamar aktif',
    features: [
      'Pencatatan kamar & penghuni dasar',
      'Tagihan bulanan manual & kwitansi PDF',
      'Pengingat WhatsApp satuan',
    ],
  },
  {
    id: 'pro',
    name: 'Juragan Pro',
    audience: 'Untuk pengelola multi-cabang bertumbuh',
    monthlyPrice: 149000,
    annualMonthlyPrice: 119000,
    propertyLimit: 'Hingga 5 properti',
    roomLimit: 'Hingga 80 kamar aktif',
    features: [
      'Tagihan bulanan otomatis dari kontrak',
      'Manajemen kas tunai penjaga kos',
      'Laporan Laba Rugi & ekspor CSV',
    ],
  },
  {
    id: 'korporat',
    name: 'Manajemen Korporat',
    audience: 'Untuk operator kos skala besar & investor',
    monthlyPrice: 349000,
    annualMonthlyPrice: 279000,
    propertyLimit: 'Properti tanpa batas',
    roomLimit: 'Kamar aktif tanpa batas',
    features: [
      'Semua fitur Juragan Pro',
      'Audit komplain & histori lengkap',
      'Dukungan prioritas penyiapan akun',
    ],
  },
];

export default function LanggananPage() {
  const {
    properties,
    rooms,
    userProfile,
    isAuthenticated,
    updateSubscriptionSettings,
  } = useKosKu();

  const currentPlan: PlanId = userProfile?.plan || 'pro';
  const [billingCycle, setBillingCycle] = useState<BillingCycleOption>(
    userProfile?.billingCycle || 'bulanan'
  );
  const [businessName, setBusinessName] = useState(
    userProfile?.businessName || 'KosKu Manajemen'
  );
  const [savingProfile, setSavingProfile] = useState(false);

  const handleSaveBusiness = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await updateSubscriptionSettings(currentPlan, billingCycle, businessName);
    } finally {
      setSavingProfile(false);
    }
  };

  return (
    <div className="space-y-8">
      <PageHeader
        title="Pengaturan & Paket Langganan"
        description="Kelola profil usaha kos pada kop kwitansi serta pilih kapasitas paket manajemen KosKu."
      />

      {/* Non-payment notice */}
      <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 flex items-start gap-3">
        <Info className="w-4 h-4 text-blue-900 shrink-0 mt-0.5" />
        <p className="text-xs text-blue-950 leading-relaxed">
          Pemrosesan pembayaran langganan daring belum diaktifkan pada tahap pratinjau ini.
          Anda dapat mengganti konfigurasi paket dan identitas usaha secara langsung untuk
          kebutuhan evaluasi.
        </p>
      </div>

      {/* Business Identity & Current Usage */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleSaveBusiness}
          className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-4"
        >
          <h2 className="text-base font-semibold text-slate-900">
            Identitas Pengelola (Tampil di Kwitansi PDF)
          </h2>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Nama Badan Usaha / Grup Kos
            </label>
            <input
              type="text"
              required
              maxLength={FIELD_LIMITS.DISPLAY_NAME_MAX}
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              className="w-full h-10 px-3 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-900"
            />
          </div>
          <div className="flex items-center justify-between pt-2">
            <span className="text-xs text-slate-500">
              {isAuthenticated
                ? 'Perubahan tersimpan ke profil Cloud Firestore Anda.'
                : 'Masuk dengan Google untuk menyimpan permanen.'}
            </span>
            <button
              type="submit"
              disabled={savingProfile}
              className="h-9 px-4 text-xs font-semibold text-white bg-[#0B1E3B] hover:bg-blue-900 rounded-lg disabled:opacity-60"
            >
              {savingProfile ? 'Menyimpan...' : 'Simpan Identitas'}
            </button>
          </div>
        </form>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h2 className="text-base font-semibold text-slate-900">
            Kapasitas Terpakai Saat Ini
          </h2>
          <div className="grid grid-cols-2 gap-4 pt-1">
            <div>
              <p className="text-xs text-slate-500">Properti Aktif</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
                {properties.length}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Unit Kamar Terdaftar</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
                {rooms.length}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Billing Cycle Selector + Tier Cards */}
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <h2 className="text-lg font-semibold text-slate-900">Pilihan Paket KosKu</h2>
          <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg w-fit">
            <button
              type="button"
              onClick={() => setBillingCycle('bulanan')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                billingCycle === 'bulanan'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Tagihan Bulanan
            </button>
            <button
              type="button"
              onClick={() => setBillingCycle('tahunan')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                billingCycle === 'tahunan'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Tahunan (Hemat 20%)
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
          {PLAN_TIERS.map((tier) => {
            const isSelected = currentPlan === tier.id;
            const displayPrice =
              billingCycle === 'tahunan' ? tier.annualMonthlyPrice : tier.monthlyPrice;

            return (
              <div
                key={tier.id}
                className={`bg-white rounded-xl p-6 flex flex-col justify-between border ${
                  isSelected
                    ? 'border-[#0B1E3B] ring-1 ring-[#0B1E3B]'
                    : 'border-slate-200'
                }`}
              >
                <div className="space-y-4">
                  <div>
                    <h3 className="text-base font-bold text-slate-900">{tier.name}</h3>
                    <p className="text-xs text-slate-500 mt-1">{tier.audience}</p>
                  </div>

                  <div className="pt-2 border-t border-slate-100">
                    <span className="text-2xl font-bold font-mono tabular-nums text-slate-900">
                      {displayPrice === 0 ? 'Gratis' : formatRupiah(displayPrice)}
                    </span>
                    {displayPrice > 0 && (
                      <span className="text-xs text-slate-500"> / bulan</span>
                    )}
                  </div>

                  <div className="text-xs text-slate-700 space-y-1 bg-slate-50 border border-slate-200 rounded-lg p-3">
                    <p className="font-semibold">{tier.propertyLimit}</p>
                    <p>{tier.roomLimit}</p>
                  </div>

                  <ul className="space-y-2.5 text-xs text-slate-700 pt-1">
                    {tier.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-2">
                        <Check className="w-4 h-4 text-[#0B1E3B] shrink-0 mt-0.5" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    updateSubscriptionSettings(tier.id, billingCycle, businessName)
                  }
                  disabled={isSelected}
                  className={`mt-6 w-full h-10 text-xs font-semibold rounded-lg transition-colors ${
                    isSelected
                      ? 'bg-slate-100 text-slate-600 cursor-default'
                      : 'bg-[#0B1E3B] hover:bg-blue-900 text-white'
                  }`}
                >
                  {isSelected ? 'Paket Aktif Saat Ini' : `Pilih Paket ${tier.name}`}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
