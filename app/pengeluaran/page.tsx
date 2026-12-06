'use client';

import React, { useMemo, useState } from 'react';
import { Plus, TrendingDown } from 'lucide-react';
import { useKosKu } from '@/components/KosKuProvider';
import { PageHeader } from '@/components/ui/PageHeader';
import { ModalDialog } from '@/components/ui/ModalDialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { formatRupiah, formatTanggalIndo } from '@/lib/format';
import { ExpenseCategory } from '@/lib/types';

const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'Listrik PLN',
  'Air PDAM',
  'Internet WiFi',
  'Kebersihan',
  'Perbaikan',
  'Gaji Penjaga',
];

export default function PengeluaranPage() {
  const { properties, expenses, addExpense } = useKosKu();
  const [propertyFilter, setPropertyFilter] = useState('semua');
  const [categoryFilter, setCategoryFilter] = useState<'semua' | ExpenseCategory>('semua');
  const [modalOpen, setModalOpen] = useState(false);

  const [propertyId, setPropertyId] = useState(properties[0]?.id || '');
  const [category, setCategory] = useState<ExpenseCategory>('Listrik PLN');
  const [description, setDescription] = useState('');
  const [expenseDate, setExpenseDate] = useState('2026-12-06');
  const [amount, setAmount] = useState('500000');
  const [recordedBy, setRecordedBy] = useState('Admin KosKu');

  const filteredExpenses = useMemo(() => {
    return expenses.filter((e) => {
      if (propertyFilter !== 'semua' && e.propertyId !== propertyFilter) return false;
      if (categoryFilter !== 'semua' && e.category !== categoryFilter) return false;
      return true;
    });
  }, [expenses, propertyFilter, categoryFilter]);

  const totalExpense = useMemo(
    () => filteredExpenses.reduce((acc, e) => acc + e.amount, 0),
    [filteredExpenses]
  );

  const handleCreateExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetProp = propertyId || properties[0]?.id;
    if (!targetProp || !description.trim()) return;

    await addExpense({
      propertyId: targetProp,
      category,
      description: description.trim(),
      expenseDate,
      amount: Math.max(1000, Number(amount) || 0),
      recordedBy: recordedBy.trim() || 'Admin KosKu',
    });

    setDescription('');
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Pengeluaran Operasional"
        description="Catat seluruh biaya listrik, air, internet, perbaikan unit, dan gaji penjaga per properti."
        actions={
          <button
            type="button"
            onClick={() => {
              if (!propertyId && properties[0]) setPropertyId(properties[0].id);
              setModalOpen(true);
            }}
            disabled={properties.length === 0}
            className="inline-flex items-center gap-2 h-10 px-4 text-sm font-semibold text-white bg-[#0B1E3B] hover:bg-blue-900 rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>Catat Pengeluaran</span>
          </button>
        }
      />

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-wrap gap-3">
          <select
            value={propertyFilter}
            onChange={(e) => setPropertyFilter(e.target.value)}
            aria-label="Filter properti pengeluaran"
            className="h-10 px-3 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-900"
          >
            <option value="semua">Semua Properti</option>
            {properties.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <select
            value={categoryFilter}
            onChange={(e) =>
              setCategoryFilter(e.target.value as 'semua' | ExpenseCategory)
            }
            aria-label="Filter kategori pengeluaran"
            className="h-10 px-3 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-900"
          >
            <option value="semua">Semua Kategori</option>
            {EXPENSE_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        <div className="text-sm text-slate-600">
          Total Terfilter:{' '}
          <span className="font-mono tabular-nums font-bold text-slate-900">
            {formatRupiah(totalExpense)}
          </span>
        </div>
      </div>

      {filteredExpenses.length === 0 ? (
        <EmptyState
          icon={TrendingDown}
          title="Belum Ada Catatan Pengeluaran"
          description="Catat setiap biaya operasional agar laporan laba rugi bulanan tetap akurat."
        />
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-6">Tanggal</th>
                  <th className="py-3 px-4">Kategori</th>
                  <th className="py-3 px-4">Properti</th>
                  <th className="py-3 px-4">Keterangan</th>
                  <th className="py-3 px-4">Dicatat Oleh</th>
                  <th className="py-3 px-6 text-right">Nominal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredExpenses.map((exp) => {
                  const prop = properties.find((p) => p.id === exp.propertyId);
                  return (
                    <tr key={exp.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3.5 px-6 font-mono text-xs text-slate-600 whitespace-nowrap">
                        {formatTanggalIndo(exp.expenseDate)}
                      </td>
                      <td className="py-3.5 px-4 font-medium text-slate-900 whitespace-nowrap">
                        {exp.category}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-600 whitespace-nowrap">
                        {prop?.name || '-'}
                      </td>
                      <td className="py-3.5 px-4 text-slate-700">{exp.description}</td>
                      <td className="py-3.5 px-4 text-xs text-slate-500 whitespace-nowrap">
                        {exp.recordedBy}
                      </td>
                      <td className="py-3.5 px-6 text-right font-mono tabular-nums font-semibold text-red-700 whitespace-nowrap">
                        -{formatRupiah(exp.amount)}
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
        title="Catat Pengeluaran Operasional"
        subtitle="Masukkan rincian biaya yang dikeluarkan untuk operasional properti kos."
      >
        <form onSubmit={handleCreateExpense} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Properti
              </label>
              <select
                required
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
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Kategori Biaya
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
                className="w-full h-10 px-3 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-900"
              >
                {EXPENSE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Deskripsi Pengeluaran
            </label>
            <input
              type="text"
              required
              maxLength={180}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Contoh: Beli token listrik lantai 2"
              className="w-full h-10 px-3 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-900"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Nominal (Rp)
              </label>
              <input
                type="number"
                required
                min={1000}
                step={5000}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full h-10 px-3 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Tanggal
              </label>
              <input
                type="date"
                required
                value={expenseDate}
                onChange={(e) => setExpenseDate(e.target.value)}
                className="w-full h-10 px-3 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Dicatat Oleh
              </label>
              <input
                type="text"
                required
                maxLength={80}
                value={recordedBy}
                onChange={(e) => setRecordedBy(e.target.value)}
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
              type="submit"
              className="h-10 px-5 text-sm font-semibold text-white bg-[#0B1E3B] hover:bg-blue-900 rounded-lg"
            >
              Simpan Pengeluaran
            </button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
