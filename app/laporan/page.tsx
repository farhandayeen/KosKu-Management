'use client';

import React, { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import { useKosKu } from '@/components/KosKuProvider';
import { PageHeader } from '@/components/ui/PageHeader';
import { downloadCsvFile, formatRupiah } from '@/lib/format';

export default function LaporanPage() {
  const { properties, payments, expenses, invoices } = useKosKu();
  const [propertyFilter, setPropertyFilter] = useState('semua');

  const scopedPayments = useMemo(
    () =>
      propertyFilter === 'semua'
        ? payments
        : payments.filter((p) => p.propertyId === propertyFilter),
    [payments, propertyFilter]
  );

  const scopedExpenses = useMemo(
    () =>
      propertyFilter === 'semua'
        ? expenses
        : expenses.filter((e) => e.propertyId === propertyFilter),
    [expenses, propertyFilter]
  );

  const totalIncome = useMemo(
    () => scopedPayments.reduce((acc, p) => acc + p.amount, 0),
    [scopedPayments]
  );
  const totalExpense = useMemo(
    () => scopedExpenses.reduce((acc, e) => acc + e.amount, 0),
    [scopedExpenses]
  );
  const netProfit = totalIncome - totalExpense;
  const marginPct =
    totalIncome > 0 ? Math.round((netProfit / totalIncome) * 100) : 0;

  const propertyBreakdown = useMemo(() => {
    return properties.filter(prop => propertyFilter === 'semua' || prop.id === propertyFilter).map((prop) => {
      const inc = payments
        .filter((p) => p.propertyId === prop.id)
        .reduce((a, b) => a + b.amount, 0);
      const exp = expenses
        .filter((e) => e.propertyId === prop.id)
        .reduce((a, b) => a + b.amount, 0);
      const pending = invoices
        .filter((i) => i.propertyId === prop.id && i.status !== 'lunas')
        .reduce((a, b) => a + b.totalAmount, 0);
      return {
        id: prop.id,
        name: prop.name,
        city: prop.city,
        income: inc,
        expense: exp,
        net: inc - exp,
        pending,
      };
    });
  }, [properties, payments, expenses, invoices, propertyFilter]);

  const categoryTotals = useMemo(() => {
    const map = new Map<string, number>();
    for (const exp of scopedExpenses) {
      map.set(exp.category, (map.get(exp.category) || 0) + exp.amount);
    }
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [scopedExpenses]);

  const handleExportCsv = () => {
    downloadCsvFile(
      'laporan-keuangan-kosku.csv',
      ['Properti', 'Kota', 'Pemasukan (IDR)', 'Pengeluaran (IDR)', 'Laba Bersih (IDR)', 'Piutang Belum Lunas (IDR)'],
      propertyBreakdown.map((row) => [
        row.name,
        row.city,
        row.income,
        row.expense,
        row.net,
        row.pending,
      ])
    );
  };

  return (
    <div className="space-y-8">
      <PageHeader
        title="Laporan Keuangan"
        description="Analisis laba rugi, perbandingan performa antar properti, serta komposisi beban operasional."
        actions={
          <>
            <select
              value={propertyFilter}
              onChange={(e) => setPropertyFilter(e.target.value)}
              aria-label="Filter properti laporan"
              className="h-10 px-3 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-900"
            >
              <option value="semua">Semua Properti</option>
              {properties.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-2 h-10 px-4 text-sm font-semibold text-white bg-[#0B1E3B] hover:bg-blue-900 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-4 h-4 shrink-0" />
              <span>Ekspor CSV</span>
            </button>
          </>
        }
      />

      {/* Laba Rugi Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Total Pemasukan</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-emerald-700 mt-2">
            {formatRupiah(totalIncome)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Total Pengeluaran</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-red-700 mt-2">
            {formatRupiah(totalExpense)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Laba Bersih Operasional</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#0B1E3B] mt-2">
            {formatRupiah(netProfit)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Marjin Keuntungan</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-2">
            {marginPct}%
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200">
            <h2 className="text-base font-semibold text-slate-900">
              Ringkasan Laba Rugi per Properti
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-6">Properti</th>
                  <th className="py-3 px-4 text-right">Pemasukan</th>
                  <th className="py-3 px-4 text-right">Pengeluaran</th>
                  <th className="py-3 px-4 text-right">Laba Bersih</th>
                  <th className="py-3 px-6 text-right">Piutang Aktif</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {propertyBreakdown.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 px-6 whitespace-nowrap">
                      <div className="font-semibold text-slate-900">{row.name}</div>
                      <div className="text-xs text-slate-500">{row.city}</div>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-emerald-700 whitespace-nowrap">
                      {formatRupiah(row.income)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-red-700 whitespace-nowrap">
                      {formatRupiah(row.expense)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                      {formatRupiah(row.net)}
                    </td>
                    <td className="py-3.5 px-6 text-right font-mono tabular-nums text-amber-700 whitespace-nowrap">
                      {formatRupiah(row.pending)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h2 className="text-base font-semibold text-slate-900 border-b border-slate-100 pb-3">
            Komposisi Pengeluaran
          </h2>
          {categoryTotals.length === 0 ? (
            <p className="text-sm text-slate-500 py-6 text-center">
              Belum ada data pengeluaran.
            </p>
          ) : (
            <div className="space-y-4">
              {categoryTotals.map(([cat, amt]) => {
                const pct =
                  totalExpense > 0 ? Math.round((amt / totalExpense) * 100) : 0;
                return (
                  <div key={cat} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-700">{cat}</span>
                      <span className="font-mono tabular-nums font-semibold text-slate-900">
                        {formatRupiah(amt)} ({pct}%)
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
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
