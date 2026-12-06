'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowUpRight,
  BedDouble,
  Building2,
  MessageCircle,
  ReceiptText,
  Wallet,
} from 'lucide-react';
import { useKosKu } from '@/components/KosKuProvider';
import { PageHeader } from '@/components/ui/PageHeader';
import { StatusText } from '@/components/ui/StatusText';
import {
  buildWhatsappHref,
  formatRupiah,
  formatTanggalIndo,
} from '@/lib/format';

export default function DashboardPage() {
  const {
    properties,
    rooms,
    tenants,
    invoices,
    payments,
    expenses,
    guardCash,
    complaints,
    isLoadingData,
  } = useKosKu();

  const [selectedPropertyId, setSelectedPropertyId] = useState<string>('semua');

  const filteredRooms = useMemo(
    () =>
      selectedPropertyId === 'semua'
        ? rooms
        : rooms.filter((r) => r.propertyId === selectedPropertyId),
    [rooms, selectedPropertyId]
  );

  const filteredInvoices = useMemo(
    () =>
      selectedPropertyId === 'semua'
        ? invoices
        : invoices.filter((i) => i.propertyId === selectedPropertyId),
    [invoices, selectedPropertyId]
  );

  const filteredPayments = useMemo(
    () =>
      selectedPropertyId === 'semua'
        ? payments
        : payments.filter((p) => p.propertyId === selectedPropertyId),
    [payments, selectedPropertyId]
  );

  const filteredExpenses = useMemo(
    () =>
      selectedPropertyId === 'semua'
        ? expenses
        : expenses.filter((e) => e.propertyId === selectedPropertyId),
    [expenses, selectedPropertyId]
  );

  const filteredGuardCash = useMemo(
    () =>
      selectedPropertyId === 'semua'
        ? guardCash
        : guardCash.filter((g) => g.propertyId === selectedPropertyId),
    [guardCash, selectedPropertyId]
  );

  const totalRevenue = useMemo(
    () => filteredPayments.reduce((acc, p) => acc + p.amount, 0),
    [filteredPayments]
  );

  const totalExpense = useMemo(
    () => filteredExpenses.reduce((acc, e) => acc + e.amount, 0),
    [filteredExpenses]
  );

  const occupiedCount = filteredRooms.filter((r) => r.status === 'terisi').length;
  const occupancyPct =
    filteredRooms.length > 0
      ? Math.round((occupiedCount / filteredRooms.length) * 100)
      : 0;

  const unpaidInvoices = useMemo(
    () => filteredInvoices.filter((i) => i.status !== 'lunas'),
    [filteredInvoices]
  );
  const unpaidTotal = useMemo(
    () => unpaidInvoices.reduce((acc, i) => acc + i.totalAmount, 0),
    [unpaidInvoices]
  );

  const guardCashBalance = useMemo(
    () =>
      filteredGuardCash.reduce((acc, tx) => {
        if (tx.type === 'terima_tunai') return acc + tx.amount;
        return acc - tx.amount;
      }, 0),
    [filteredGuardCash]
  );

  const openComplaints = useMemo(
    () =>
      complaints.filter(
        (c) =>
          c.status !== 'selesai' &&
          (selectedPropertyId === 'semua' || c.propertyId === selectedPropertyId)
      ),
    [complaints, selectedPropertyId]
  );

  const monthlyCashflow = useMemo(() => {
    const now = new Date();
    return Array.from({ length: 6 }, (_, index) => {
      const month = new Date(now.getFullYear(), now.getMonth() - 5 + index, 1);
      const key = `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, '0')}`;
      return {
        month: month.toLocaleDateString('id-ID', { month: 'short' }),
        pemasukan: filteredPayments.filter(p => p.paymentDate.startsWith(key)).reduce((sum, p) => sum + p.amount, 0),
        pengeluaran: filteredExpenses.filter(e => e.expenseDate.startsWith(key)).reduce((sum, e) => sum + e.amount, 0),
      };
    });
  }, [filteredPayments, filteredExpenses]);

  const maxSeriesValue = Math.max(
    ...monthlyCashflow.map((m) => Math.max(m.pemasukan, m.pengeluaran)),
    1
  );

  return (
    <div className="space-y-8">
      <PageHeader
        title="Ringkasan Operasional"
        description="Pantau tingkat hunian, arus kas, tagihan jatuh tempo, dan komplain penghuni di seluruh properti kos Anda."
        actions={
          <>
            <select
              value={selectedPropertyId}
              onChange={(e) => setSelectedPropertyId(e.target.value)}
              aria-label="Filter properti"
              className="h-10 px-3.5 text-sm bg-white border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-900"
            >
              <option value="semua">Semua Properti ({properties.length})</option>
              {properties.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <Link
              href="/tagihan"
              className="inline-flex items-center gap-2 h-10 px-4 text-sm font-semibold text-white bg-[#0B1E3B] hover:bg-blue-900 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <ReceiptText className="w-4 h-4 shrink-0" />
              <span>Kelola Tagihan</span>
            </Link>
          </>
        }
      />

      {/* 4-Column KPI Strip */}
      {isLoadingData ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="h-28 bg-white border border-slate-200 rounded-xl animate-pulse"
            />
          ))}
        </div>
      ) : (
        <section
          aria-label="Metrik Utama"
          className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
        >
          <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-3">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Pemasukan Terkumpul</span>
              <Wallet className="w-4 h-4 text-slate-400" />
            </div>
            <div className="text-2xl font-bold font-mono tabular-nums text-slate-900">
              {formatRupiah(totalRevenue)}
            </div>
            <div className="text-xs text-slate-500 flex items-center gap-2">
              <span>{filteredPayments.length} transaksi lunas</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                Beban {formatRupiah(totalExpense)}
              </span>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-3">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Tingkat Hunian Kamar</span>
              <BedDouble className="w-4 h-4 text-slate-400" />
            </div>
            <div className="text-2xl font-bold font-mono tabular-nums text-slate-900">
              {occupancyPct}%
            </div>
            <div className="text-xs text-slate-500 flex items-center gap-2">
              <span className="font-mono tabular-nums">
                {occupiedCount} / {filteredRooms.length} kamar terisi
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {filteredRooms.filter((r) => r.status === 'kosong').length} kosong
              </span>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-3">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Tagihan Belum Lunas</span>
              <ReceiptText className="w-4 h-4 text-slate-400" />
            </div>
            <div className="text-2xl font-bold font-mono tabular-nums text-slate-900">
              {formatRupiah(unpaidTotal)}
            </div>
            <div className="text-xs text-slate-500 flex items-center gap-2">
              <span>{unpaidInvoices.length} tagihan aktif</span>
              <span aria-hidden="true">·</span>
              <span className="text-red-700 font-medium">
                {unpaidInvoices.filter((i) => i.status === 'jatuh_tempo').length} jatuh tempo
              </span>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-3">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Saldo Kas Penjaga</span>
              <Building2 className="w-4 h-4 text-slate-400" />
            </div>
            <div className="text-2xl font-bold font-mono tabular-nums text-slate-900">
              {formatRupiah(guardCashBalance)}
            </div>
            <div className="text-xs text-slate-500 flex items-center gap-2">
              <span>Tunai di pos penjaga</span>
              <span aria-hidden="true">·</span>
              <span>{openComplaints.length} komplain terbuka</span>
            </div>
          </div>
        </section>
      )}

      {/* Cashflow & Property Occupancy Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-5 border-b border-slate-100">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Arus Kas 6 Bulan Terakhir
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Perbandingan pemasukan sewa dan pengeluaran operasional
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#0B1E3B]" />
                Pemasukan
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-slate-300" />
                Pengeluaran
              </span>
            </div>
          </div>

          <div className="pt-6 grid grid-cols-6 gap-1 sm:gap-5 items-end h-56">
            {monthlyCashflow.map((item) => {
              const incHeight = Math.round((item.pemasukan / maxSeriesValue) * 145);
              const expHeight = Math.round((item.pengeluaran / maxSeriesValue) * 145);
              return (
                <div key={item.month} className="flex flex-col items-center gap-2">
                  <div className="flex items-end gap-1.5 h-40">
                    <div
                      title={`Pemasukan ${item.month}: ${formatRupiah(item.pemasukan)}`}
                      style={{ height: `${incHeight}px` }}
                      className="w-2.5 sm:w-6 bg-[#0B1E3B] rounded-t-sm transition-all"
                    />
                    <div
                      title={`Pengeluaran ${item.month}: ${formatRupiah(item.pengeluaran)}`}
                      style={{ height: `${expHeight}px` }}
                      className="w-2.5 sm:w-6 bg-slate-300 rounded-t-sm transition-all"
                    />
                  </div>
                  <span className="text-xs font-medium text-slate-600">{item.month}</span>
                </div>
              );
            })}
          </div>
          <div className="mt-4 border-t border-slate-100 pt-3 space-y-2 text-xs"><div className="grid grid-cols-[auto_1fr_1fr] gap-2 font-semibold"><span className="w-8">Bulan</span><span className="text-right">Pemasukan</span><span className="text-right">Pengeluaran</span></div>
            {monthlyCashflow.map(item => <div key={item.month} className="grid grid-cols-[auto_1fr_1fr] gap-2 items-center">
              <span className="text-slate-600 w-8">{item.month}</span>
              <span className="text-right text-slate-900 break-words" aria-label="Pemasukan">{formatRupiah(item.pemasukan)}</span>
              <span className="text-right text-slate-500 break-words" aria-label="Pengeluaran">{formatRupiah(item.pengeluaran)}</span>
            </div>)}
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 flex flex-col">
          <div className="flex items-center justify-between pb-4 border-b border-slate-100">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Hunian per Properti
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Kapasitas unit dan penjaga lapangan
              </p>
            </div>
            <Link
              href="/properti"
              className="text-xs font-semibold text-blue-900 hover:underline inline-flex items-center gap-1 whitespace-nowrap"
            >
              <span>Lihat Semua</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="divide-y divide-slate-100 flex-1">
            {properties.length === 0 ? (
              <p className="text-sm text-slate-500 py-8 text-center">
                Belum ada properti terdaftar.
              </p>
            ) : (
              properties.map((prop) => {
                const propRooms = rooms.filter((r) => r.propertyId === prop.id);
                const terisi = propRooms.filter((r) => r.status === 'terisi').length;
                const pct =
                  propRooms.length > 0
                    ? Math.round((terisi / propRooms.length) * 100)
                    : 0;
                return (
                  <div key={prop.id} className="py-4 space-y-2">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 truncate">
                          {prop.name}
                        </p>
                        <p className="text-xs text-slate-500 truncate">
                          {prop.city} · Penjaga: {prop.guardName}
                        </p>
                      </div>
                      <span className="text-xs font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                        {terisi}/{propRooms.length} ({pct}%)
                      </span>
                    </div>
                    <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                      <div
                        style={{ width: `${pct}%` }}
                        className="h-full bg-[#0B1E3B] rounded-full"
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </section>

      {/* Unpaid Invoices & Quick WhatsApp Reminder Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Tagihan Menunggu & Jatuh Tempo
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Kirim pengingat WhatsApp langsung atau catat pelunasan tagihan
            </p>
          </div>
          <Link
            href="/tagihan"
            className="text-xs font-semibold text-blue-900 hover:underline inline-flex items-center gap-1 whitespace-nowrap"
          >
            <span>Buka Modul Tagihan</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                <th className="py-3 px-6">No. Tagihan</th>
                <th className="py-3 px-4">Penghuni</th>
                <th className="py-3 px-4">Properti & Kamar</th>
                <th className="py-3 px-4">Jatuh Tempo</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Nominal</th>
                <th className="py-3 px-6 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {unpaidInvoices.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-sm text-slate-500">
                    Seluruh tagihan periode berjalan sudah lunas.
                  </td>
                </tr>
              ) : (
                unpaidInvoices.map((inv) => {
                  const tenant = tenants.find((t) => t.id === inv.tenantId);
                  const room = rooms.find((r) => r.id === inv.roomId);
                  const prop = properties.find((p) => p.id === inv.propertyId);
                  const waMessage = `Halo Kak ${tenant?.fullName || 'Penghuni'}, ini pengingat tagihan sewa ${prop?.name || 'kos'} kamar ${room?.roomNumber || '-'} periode ${inv.period} sebesar ${formatRupiah(inv.totalAmount)} (jatuh tempo ${formatTanggalIndo(inv.dueDate)}). Terima kasih.`;

                  return (
                    <tr key={inv.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3.5 px-6 font-mono text-xs text-slate-700 whitespace-nowrap">
                        {inv.invoiceNumber}
                      </td>
                      <td className="py-3.5 px-4 font-medium text-slate-900 whitespace-nowrap">
                        {tenant?.fullName || '-'}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-600 whitespace-nowrap">
                        {prop?.name || '-'} · Kamar {room?.roomNumber || '-'}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs text-slate-600 whitespace-nowrap">
                        {formatTanggalIndo(inv.dueDate)}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {inv.status === 'jatuh_tempo' ? (
                          <StatusText label="Jatuh Tempo" tone="danger" />
                        ) : (
                          <StatusText label="Belum Bayar" tone="warning" />
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                        {formatRupiah(inv.totalAmount)}
                      </td>
                      <td className="py-3.5 px-6 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-3">
                          {tenant?.phone && (
                            <a
                              href={buildWhatsappHref(tenant.phone, waMessage)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 hover:text-emerald-800"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                              <span>WhatsApp</span>
                            </a>
                          )}
                          <Link
                            href="/tagihan"
                            className="text-xs font-semibold text-[#0B1E3B] hover:underline"
                          >
                            Catat Bayar
                          </Link>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
