'use client';

import React, { Suspense, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { FileCheck2, Printer } from 'lucide-react';
import { useKosKu } from '@/components/KosKuProvider';
import { PageHeader } from '@/components/ui/PageHeader';
import { EmptyState } from '@/components/ui/EmptyState';
import { formatRupiah, formatTanggalIndo, terbilangRupiah } from '@/lib/format';

function KwitansiContent() {
  const searchParams = useSearchParams();
  const initialReceipt = searchParams.get('receipt');

  const { properties, rooms, tenants, invoices, payments, userProfile } = useKosKu();
  const [selectedReceiptId, setSelectedReceiptId] = useState<string>(() => {
    if (initialReceipt) {
      const found = payments.find((p) => p.receiptNumber === initialReceipt);
      if (found) return found.id;
    }
    return payments[0]?.id || '';
  });

  const activePayment = useMemo(() => {
    if (initialReceipt && !selectedReceiptId) {
      const byQuery = payments.find((p) => p.receiptNumber === initialReceipt);
      if (byQuery) return byQuery;
    }
    return payments.find((p) => p.id === selectedReceiptId) || payments[0] || null;
  }, [initialReceipt, payments, selectedReceiptId]);

  const tenant = activePayment
    ? tenants.find((t) => t.id === activePayment.tenantId)
    : null;
  const property = activePayment
    ? properties.find((p) => p.id === activePayment.propertyId)
    : null;
  const invoice = activePayment
    ? invoices.find((i) => i.id === activePayment.invoiceId)
    : null;
  const room = invoice ? rooms.find((r) => r.id === invoice.roomId) : null;

  return (
    <div className="space-y-6">
      <div className="no-print">
        <PageHeader
          title="Kwitansi Pembayaran PDF"
          description="Pratinjau dan cetak kwitansi resmi pembayaran sewa kos dalam format PDF siap kirim."
          actions={
            <button
              type="button"
              onClick={() => window.print()}
              disabled={!activePayment}
              className="inline-flex items-center gap-2 h-10 px-4 text-sm font-semibold text-white bg-[#0B1E3B] hover:bg-blue-900 rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              <Printer className="w-4 h-4 shrink-0" />
              <span>Cetak / Simpan PDF</span>
            </button>
          }
        />
      </div>

      {payments.length === 0 ? (
        <EmptyState
          icon={FileCheck2}
          title="Belum Ada Kwitansi Tersedia"
          description="Kwitansi resmi akan dibuat otomatis setiap kali pembayaran tagihan dicatat."
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Receipt Selector List */}
          <div className="no-print lg:col-span-4 bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70">
              <h2 className="text-xs font-semibold text-slate-600">
                Pilih Nomor Kwitansi ({payments.length})
              </h2>
            </div>
            <div className="divide-y divide-slate-100 max-h-[540px] overflow-y-auto">
              {payments.map((pay) => {
                const t = tenants.find((item) => item.id === pay.tenantId);
                const isSelected = activePayment?.id === pay.id;
                return (
                  <button
                    key={pay.id}
                    type="button"
                    onClick={() => setSelectedReceiptId(pay.id)}
                    className={`w-full text-left px-4 py-3.5 transition-colors flex items-center justify-between gap-3 ${
                      isSelected ? 'bg-blue-50/80' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="font-mono text-xs font-semibold text-slate-900 truncate">
                        {pay.receiptNumber}
                      </p>
                      <p className="text-xs text-slate-600 truncate mt-0.5">
                        {t?.fullName || '-'} · {formatTanggalIndo(pay.paymentDate)}
                      </p>
                    </div>
                    <span className="font-mono tabular-nums text-xs font-semibold text-slate-900 shrink-0">
                      {formatRupiah(pay.amount)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Printable Official Kwitansi Sheet */}
          {activePayment && (
            <div className="print-only-area lg:col-span-8 bg-white border border-slate-200 rounded-xl p-6 sm:p-10 space-y-8">
              <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 pb-6 border-b-2 border-[#0B1E3B]">
                <div>
                  <p className="text-xl font-bold tracking-tight text-[#0B1E3B]">
                    {userProfile?.businessName || 'KosKu Manajemen'}
                  </p>
                  <p className="text-sm font-medium text-slate-800 mt-1">
                    {property?.name || 'Properti Kos'}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {property?.address || ''}{property?.city ? `, ${property.city}` : ''}
                  </p>
                </div>
                <div className="sm:text-right">
                  <p className="text-xs font-semibold text-slate-500">KWITANSI RESMI</p>
                  <p className="font-mono text-base font-bold text-slate-900 mt-0.5">
                    {activePayment.receiptNumber}
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    Tanggal: {formatTanggalIndo(activePayment.paymentDate)}
                  </p>
                </div>
              </div>

              <dl className="divide-y divide-slate-200 text-sm">
                <div className="py-3.5 grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <dt className="text-slate-500 font-medium">Sudah Terima Dari</dt>
                  <dd className="sm:col-span-2 font-semibold text-slate-900">
                    {tenant?.fullName || '-'}
                  </dd>
                </div>
                <div className="py-3.5 grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <dt className="text-slate-500 font-medium">Uang Sejumlah</dt>
                  <dd className="sm:col-span-2">
                    <span className="inline-block font-mono text-base font-bold text-[#0B1E3B] bg-slate-100 px-3 py-1 rounded">
                      {formatRupiah(activePayment.amount)}
                    </span>
                  </dd>
                </div>
                <div className="py-3.5 grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <dt className="text-slate-500 font-medium">Terbilang</dt>
                  <dd className="sm:col-span-2 italic font-medium text-slate-800">
                    {terbilangRupiah(activePayment.amount)}
                  </dd>
                </div>
                <div className="py-3.5 grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <dt className="text-slate-500 font-medium">Untuk Pembayaran</dt>
                  <dd className="sm:col-span-2 text-slate-800 space-y-1">
                    <p className="font-medium">
                      Sewa Kamar {room?.roomNumber || '-'} ({property?.name || '-'}) — Periode{' '}
                      {invoice?.period || '-'}
                    </p>
                    <p className="text-xs text-slate-500">
                      Ref. Tagihan: {invoice?.invoiceNumber || '-'} · Metode:{' '}
                      {activePayment.method}
                      {activePayment.guardName ? ` (${activePayment.guardName})` : ''}
                    </p>
                    {activePayment.notes && (
                      <p className="text-xs text-slate-500">
                        Catatan: {activePayment.notes}
                      </p>
                    )}
                  </dd>
                </div>
              </dl>

              <div className="pt-6 border-t border-slate-200 flex flex-col sm:flex-row sm:items-end justify-between gap-6">
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-emerald-700">
                    STATUS PEMBAYARAN: LUNAS
                  </p>
                  <p className="text-xs text-slate-500">
                    Kwitansi ini diterbitkan secara elektronik melalui sistem KosKu.
                  </p>
                </div>
                <div className="sm:text-right space-y-10">
                  <p className="text-xs text-slate-600">
                    {property?.city || 'Indonesia'}, {formatTanggalIndo(activePayment.paymentDate)}
                  </p>
                  <div className="border-t border-slate-300 pt-1.5 min-w-[180px]">
                    <p className="text-xs font-semibold text-slate-900">
                      {activePayment.guardName || userProfile?.displayName || 'Pengelola KosKu'}
                    </p>
                    <p className="text-[11px] text-slate-500">Penerima / Pengelola Kos</p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function KwitansiPage() {
  return (
    <Suspense
      fallback={
        <div className="h-64 bg-white border border-slate-200 rounded-xl animate-pulse" />
      }
    >
      <KwitansiContent />
    </Suspense>
  );
}
