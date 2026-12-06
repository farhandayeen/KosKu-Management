'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { FileCheck2, Search, Wallet } from 'lucide-react';
import { useKosKu } from '@/components/KosKuProvider';
import { PageHeader } from '@/components/ui/PageHeader';
import { EmptyState } from '@/components/ui/EmptyState';
import { formatRupiah, formatTanggalIndo } from '@/lib/format';

export default function PembayaranPage() {
  const { properties, tenants, invoices, payments } = useKosKu();
  const [propertyFilter, setPropertyFilter] = useState('semua');
  const [searchQuery, setSearchQuery] = useState('');

  const filteredPayments = useMemo(() => {
    return payments.filter((p) => {
      if (propertyFilter !== 'semua' && p.propertyId !== propertyFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const tenant = tenants.find((t) => t.id === p.tenantId);
        if (
          !p.receiptNumber.toLowerCase().includes(q) &&
          !(tenant?.fullName.toLowerCase().includes(q) ?? false) &&
          !p.method.toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [payments, propertyFilter, searchQuery, tenants]);

  const totalCollected = useMemo(
    () => filteredPayments.reduce((acc, p) => acc + p.amount, 0),
    [filteredPayments]
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Catatan Pembayaran"
        description="Buku besar seluruh penerimaan pembayaran sewa kamar yang telah terverifikasi."
        actions={
          <div className="bg-white border border-slate-200 rounded-lg px-4 py-2 text-right">
            <span className="text-[11px] font-medium text-slate-500 block">
              Total Tercatat
            </span>
            <span className="text-sm font-bold font-mono tabular-nums text-slate-900">
              {formatRupiah(totalCollected)}
            </span>
          </div>
        }
      />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari no. kwitansi, penghuni, atau metode..."
            className="h-10 pl-9 pr-3 text-sm bg-white border border-slate-200 rounded-lg w-full sm:w-72 focus:outline-none focus:ring-2 focus:ring-blue-900"
          />
        </div>
        <select
          value={propertyFilter}
          onChange={(e) => setPropertyFilter(e.target.value)}
          aria-label="Filter properti pembayaran"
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

      {filteredPayments.length === 0 ? (
        <EmptyState
          icon={Wallet}
          title="Belum Ada Catatan Pembayaran"
          description="Catat pelunasan tagihan melalui halaman Tagihan Bulanan untuk membuat arsip pembayaran dan kwitansi."
        />
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-6">No. Kwitansi</th>
                  <th className="py-3 px-4">Tanggal Bayar</th>
                  <th className="py-3 px-4">Penghuni & Properti</th>
                  <th className="py-3 px-4">Metode Pembayaran</th>
                  <th className="py-3 px-4">Keterangan</th>
                  <th className="py-3 px-4 text-right">Nominal</th>
                  <th className="py-3 px-6 text-right">Dokumen</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredPayments.map((pay) => {
                  const tenant = tenants.find((t) => t.id === pay.tenantId);
                  const prop = properties.find((p) => p.id === pay.propertyId);
                  const inv = invoices.find((i) => i.id === pay.invoiceId);
                  return (
                    <tr key={pay.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3.5 px-6 font-mono text-xs font-semibold text-slate-800 whitespace-nowrap">
                        {pay.receiptNumber}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs text-slate-600 whitespace-nowrap">
                        {formatTanggalIndo(pay.paymentDate)}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="font-medium text-slate-900">
                          {tenant?.fullName || '-'}
                        </div>
                        <div className="text-xs text-slate-500">
                          {prop?.name || '-'} · {inv?.period || '-'}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-700 whitespace-nowrap">
                        <div>{pay.method}</div>
                        {pay.guardName && (
                          <div className="text-[11px] text-slate-500">
                            Diterima: {pay.guardName}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-600 max-w-[220px] truncate">
                        {pay.notes || '-'}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-emerald-700 whitespace-nowrap">
                        {formatRupiah(pay.amount)}
                      </td>
                      <td className="py-3.5 px-6 text-right whitespace-nowrap">
                        <Link
                          href={`/kwitansi?receipt=${encodeURIComponent(pay.receiptNumber)}`}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0B1E3B] hover:underline"
                        >
                          <FileCheck2 className="w-3.5 h-3.5" />
                          <span>Kwitansi PDF</span>
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
