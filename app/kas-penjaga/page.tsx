'use client';

import React, { useMemo, useState } from 'react';
import { Coins, Plus } from 'lucide-react';
import { useKosKu } from '@/components/KosKuProvider';
import { PageHeader } from '@/components/ui/PageHeader';
import { StatusText } from '@/components/ui/StatusText';
import { ModalDialog } from '@/components/ui/ModalDialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { formatRupiah, formatTanggalIndo } from '@/lib/format';
import { GuardCashType } from '@/lib/types';

export default function KasPenjagaPage() {
  const { properties, guardCash, addGuardCashTx } = useKosKu();
  const [propertyFilter, setPropertyFilter] = useState('semua');
  const [modalOpen, setModalOpen] = useState(false);

  const [propertyId, setPropertyId] = useState(properties[0]?.id || '');
  const [type, setType] = useState<GuardCashType>('setor_pemilik');
  const [amount, setAmount] = useState('1000000');
  const [txDate, setTxDate] = useState('2026-12-06');
  const [notes, setNotes] = useState('');

  const guardSummaries = useMemo(() => {
    const map = new Map<
      string,
      { guardName: string; propertyName: string; masuk: number; keluar: number; saldo: number }
    >();

    for (const prop of properties) {
      map.set(prop.id, {
        guardName: prop.guardName,
        propertyName: prop.name,
        masuk: 0,
        keluar: 0,
        saldo: 0,
      });
    }

    for (const tx of guardCash) {
      const existing = map.get(tx.propertyId) || {
        guardName: tx.guardName,
        propertyName: '-',
        masuk: 0,
        keluar: 0,
        saldo: 0,
      };
      if (tx.type === 'terima_tunai') {
        existing.masuk += tx.amount;
        existing.saldo += tx.amount;
      } else {
        existing.keluar += tx.amount;
        existing.saldo -= tx.amount;
      }
      map.set(tx.propertyId, existing);
    }

    return Array.from(map.entries()).map(([propId, val]) => ({
      propId,
      ...val,
    }));
  }, [properties, guardCash]);

  const filteredTx = useMemo(() => {
    return guardCash.filter(
      (tx) => propertyFilter === 'semua' || tx.propertyId === propertyFilter
    );
  }, [guardCash, propertyFilter]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetProp = properties.find((p) => p.id === (propertyId || properties[0]?.id));
    if (!targetProp || !notes.trim()) return;

    await addGuardCashTx({
      propertyId: targetProp.id,
      guardName: targetProp.guardName,
      type,
      amount: Math.max(1000, Number(amount) || 0),
      txDate,
      notes: notes.trim(),
    });

    setNotes('');
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Manajemen Kas Penjaga"
        description="Pantau uang tunai yang diterima penjaga kos, pengeluaran kas kecil harian, serta serah terima setoran ke pemilik."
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
            <span>Catat Mutasi Kas</span>
          </button>
        }
      />

      {/* Per-Guard Balance Strip */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {guardSummaries.map((item) => (
          <div
            key={item.propId}
            className="bg-white border border-slate-200 rounded-xl p-5 space-y-3"
          >
            <div>
              <p className="text-sm font-semibold text-slate-900">{item.guardName}</p>
              <p className="text-xs text-slate-500">{item.propertyName}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Saldo Tunai di Tangan</p>
              <p className="text-xl font-bold font-mono tabular-nums text-[#0B1E3B] mt-0.5">
                {formatRupiah(item.saldo)}
              </p>
            </div>
            <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
              <span>Masuk: {formatRupiah(item.masuk)}</span>
              <span>Keluar/Setor: {formatRupiah(item.keluar)}</span>
            </div>
          </div>
        ))}
      </div>

      <div className="flex items-center justify-end">
        <select
          value={propertyFilter}
          onChange={(e) => setPropertyFilter(e.target.value)}
          aria-label="Filter properti kas penjaga"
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

      {filteredTx.length === 0 ? (
        <EmptyState
          icon={Coins}
          title="Belum Ada Mutasi Kas Penjaga"
          description="Mutasi kas tunai tercatat otomatis saat pembayaran tunai diterima atau saat Anda mencatat setoran penjaga."
        />
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-6">Tanggal</th>
                  <th className="py-3 px-4">Penjaga & Properti</th>
                  <th className="py-3 px-4">Jenis Transaksi</th>
                  <th className="py-3 px-4">Keterangan</th>
                  <th className="py-3 px-6 text-right">Nominal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredTx.map((tx) => {
                  const prop = properties.find((p) => p.id === tx.propertyId);
                  return (
                    <tr key={tx.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3.5 px-6 font-mono text-xs text-slate-600 whitespace-nowrap">
                        {formatTanggalIndo(tx.txDate)}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="font-medium text-slate-900">{tx.guardName}</div>
                        <div className="text-xs text-slate-500">{prop?.name || '-'}</div>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {tx.type === 'terima_tunai' ? (
                          <StatusText label="Terima Tunai" tone="success" />
                        ) : tx.type === 'operasional' ? (
                          <StatusText label="Kas Kecil Operasional" tone="warning" />
                        ) : (
                          <StatusText label="Setor ke Pemilik" tone="info" />
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-slate-700">{tx.notes}</td>
                      <td
                        className={`py-3.5 px-6 text-right font-mono tabular-nums font-semibold whitespace-nowrap ${
                          tx.type === 'terima_tunai' ? 'text-emerald-700' : 'text-slate-900'
                        }`}
                      >
                        {tx.type === 'terima_tunai' ? '+' : '-'}
                        {formatRupiah(tx.amount)}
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
        title="Catat Mutasi Kas Penjaga"
        subtitle="Catat dana kas kecil, penerimaan tunai, atau setoran tunai dari penjaga ke pemilik."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Properti & Penjaga
              </label>
              <select
                required
                value={propertyId || properties[0]?.id || ''}
                onChange={(e) => setPropertyId(e.target.value)}
                className="w-full h-10 px-3 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-900"
              >
                {properties.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.guardName} ({p.name})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Jenis Mutasi
              </label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as GuardCashType)}
                className="w-full h-10 px-3 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-900"
              >
                <option value="setor_pemilik">Setor Tunai ke Pemilik</option>
                <option value="operasional">Belanja Kas Kecil Operasional</option>
                <option value="terima_tunai">Tambah Dana / Terima Tunai</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
                Tanggal Transaksi
              </label>
              <input
                type="date"
                required
                value={txDate}
                onChange={(e) => setTxDate(e.target.value)}
                className="w-full h-10 px-3 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-900"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Catatan Serah Terima / Keperluan
            </label>
            <input
              type="text"
              required
              maxLength={180}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Contoh: Setor uang sewa tunai ke BCA pemilik"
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
              type="submit"
              className="h-10 px-5 text-sm font-semibold text-white bg-[#0B1E3B] hover:bg-blue-900 rounded-lg"
            >
              Simpan Mutasi
            </button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
