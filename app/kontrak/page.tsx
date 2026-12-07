'use client';

import React, { useMemo, useState } from 'react';
import { FileSignature, Plus } from 'lucide-react';
import { useKosKu } from '@/components/KosKuProvider';
import { PageHeader } from '@/components/ui/PageHeader';
import { StatusText } from '@/components/ui/StatusText';
import { ModalDialog } from '@/components/ui/ModalDialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { formatRupiah, formatTanggalIndo } from '@/lib/format';
import { Contract, ContractBillingCycle, ContractStatus } from '@/lib/types';

import { hasActiveContract } from '@/lib/crud-utils';
import { contractDisplayStatus, addMonthsClamped } from '@/lib/billing-schedule';
import { todayWita } from '@/lib/transaction-utils';

export default function KontrakPage() {
  const { properties, rooms, tenants, contracts, addContract, updateContract, endContract, removeContract } = useKosKu();
  const [statusFilter, setStatusFilter] = useState<'semua' | ContractStatus | 'belum_mulai'>('semua');
  const [modalOpen, setModalOpen] = useState(false);
  const [busy,setBusy]=useState(false);
  const [editId,setEditId]=useState('');
  const [monthlyRent,setMonthlyRent]=useState('0');
  const today=todayWita();
  const {showToast}=useKosKu();
  const [actionBusy,setActionBusy]=useState<string|null>(null);

  const eligibleTenants = tenants.filter(t=>t.status==='aktif' && rooms.some(r=>r.id===t.roomId && r.propertyId===t.propertyId && r.status==='terisi') && !hasActiveContract(contracts,t.id,t.roomId));
  const [tenantId, setTenantId] = useState('');
  const [billingCycle, setBillingCycle] = useState<ContractBillingCycle>('Bulanan');
  const [startDate, setStartDate] = useState('2026-12-06');
  const [endDate, setEndDate] = useState('2027-12-06');
  const [depositAmount, setDepositAmount] = useState('1500000');

  const filteredContracts = useMemo(() => {
    return contracts.filter(
      (c) => statusFilter === 'semua' || contractDisplayStatus(c,today) === statusFilter
    );
  }, [contracts, statusFilter,today]);

  const handleCreateContract = async (e: React.FormEvent) => {
    e.preventDefault();
    const tenant = eligibleTenants.find(t=>t.id===tenantId) || eligibleTenants[0];
    if (!editId && !tenant) {showToast('Tidak ada penghuni yang memenuhi syarat.','error');return;}
    const room = rooms.find((r) => r.id === tenant?.roomId);

    if(busy) return;
    if(endDate <= startDate) {showToast('Tanggal akhir harus setelah tanggal mulai.','error');return;}
    setBusy(true);
    try {
    if(editId) await updateContract(editId,{startDate,endDate,billingCycle,monthlyRent:Number(monthlyRent),depositAmount:Number(depositAmount)});
    else if(tenant) await addContract({
      propertyId: tenant.propertyId,
      roomId: tenant.roomId,
      tenantId: tenant.id,
      startDate,
      endDate,
      billingCycle,
      monthlyRent: room?.monthlyPrice || 2000000,
      depositAmount: Math.max(0, Number(depositAmount) || 0),
      status: 'aktif',
    });

    } catch(err){showToast(err instanceof Error?err.message:'Gagal menyimpan kontrak. Periksa data dan koneksi.','error');return;}finally{setBusy(false);}
    setModalOpen(false);
  };

  const edit=(ctr:Contract)=>{setEditId(ctr.id);setTenantId(ctr.tenantId);setStartDate(ctr.startDate);setEndDate(ctr.endDate);setBillingCycle(ctr.billingCycle);setMonthlyRent(String(ctr.monthlyRent));setDepositAmount(String(ctr.depositAmount));setModalOpen(true);};
  const act=async(ctr:Contract,kind:'end'|'remove')=>{
    if(actionBusy||busy)return;
    if(!window.confirm(kind==='end'?'Akhiri kontrak? Riwayat tetap tersimpan.':'Hapus kontrak tanpa riwayat tagihan?'))return;
    setActionBusy(ctr.id);
    try{if(kind==='end')await endContract(ctr.id);else await removeContract(ctr.id);}
    catch(e){showToast(e instanceof Error?e.message:'Gagal','error');}
    finally{setActionBusy(null);}
  };
  const status=(ctr:Contract)=>{
    const s=contractDisplayStatus(ctr,today);
    return s==='belum_mulai'?<StatusText label="Belum Dimulai" tone="neutral"/>:s==='aktif'?<StatusText label="Aktif" tone="success"/>:s==='akan_berakhir'?<StatusText label="Akan Berakhir" tone="warning"/>:<StatusText label="Berakhir" tone="neutral"/>;
  };
  const actions=(ctr:Contract)=><div className="flex flex-wrap gap-2">
    {ctr.status!=='berakhir'&&<>
      <button type="button" disabled={Boolean(actionBusy)||busy} className="px-3 py-2 text-xs font-semibold text-white bg-[#0B1E3B] rounded-lg disabled:opacity-50" onClick={()=>edit(ctr)}>Edit / Perpanjang</button>
      <button type="button" disabled={Boolean(actionBusy)||busy} className="px-3 py-2 text-xs font-semibold text-amber-800 border border-amber-200 rounded-lg disabled:opacity-50" onClick={()=>act(ctr,'end')}>Akhiri</button>
    </>}
    <button type="button" disabled={Boolean(actionBusy)||busy} className="px-3 py-2 text-xs font-semibold text-red-700 border border-red-200 rounded-lg disabled:opacity-50" onClick={()=>act(ctr,'remove')}>Hapus</button>
  </div>;
  return (
    <div className="w-full min-w-0 max-w-full space-y-6">
      <PageHeader
        title="Kontrak Sewa"
        description="Pantau masa berlaku perjanjian sewa, nilai uang jaminan (deposit), dan siklus penagihan per penghuni."
        actions={
          <button
            type="button"
            onClick={() => {
              setEditId('');setTenantId(eligibleTenants[0]?.id || '');setStartDate(eligibleTenants[0]?.moveInDate || today);setEndDate(addMonthsClamped(eligibleTenants[0]?.moveInDate || today,12));
              setModalOpen(true);
            }}
            disabled={eligibleTenants.length === 0}
            className="inline-flex items-center gap-2 h-10 px-4 text-sm font-semibold text-white bg-[#0B1E3B] hover:bg-blue-900 rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>Buat Kontrak Baru</span>
          </button>
        }
      />

      <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg w-full max-w-full sm:w-fit">
        {(
          [
            { value: 'semua', label: 'Semua Kontrak' },
            { value: 'aktif', label: 'Aktif' },
            { value: 'belum_mulai', label: 'Belum Dimulai' },
            { value: 'akan_berakhir', label: 'Akan Berakhir' },
            { value: 'berakhir', label: 'Berakhir' },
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

      {filteredContracts.length === 0 ? (
        <EmptyState
          icon={FileSignature}
          title="Belum Ada Kontrak Sewa"
          description="Buat perjanjian kontrak sewa untuk mengaktifkan tagihan bulanan otomatis."
        />
      ) : (
        <div className="w-full min-w-0 max-w-full">
          <div className="grid gap-3 lg:hidden">
            {filteredContracts.map(ctr=>{
              const tenant=tenants.find(t=>t.id===ctr.tenantId),prop=properties.find(p=>p.id===ctr.propertyId),room=rooms.find(r=>r.id===ctr.roomId);
              return <article key={ctr.id} className="min-w-0 rounded-xl border border-slate-200 bg-white p-4 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-2"><div className="min-w-0"><p className="font-semibold break-words">{tenant?.fullName||'-'}</p><p className="text-xs text-slate-500 break-words">{prop?.name||'-'} · Kamar {room?.roomNumber||'-'}</p></div>{status(ctr)}</div>
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div className="min-w-0"><p className="text-xs text-slate-500">Mulai kontrak</p><p>{formatTanggalIndo(ctr.startDate)}</p></div>
                  <div className="min-w-0"><p className="text-xs text-slate-500">Berakhir</p><p>{formatTanggalIndo(ctr.endDate)}</p></div>
                  <div className="min-w-0"><p className="text-xs text-slate-500">Sewa / bulan</p><p className="font-semibold break-words">{formatRupiah(ctr.monthlyRent)}</p></div>
                  <div className="min-w-0"><p className="text-xs text-slate-500">Deposit</p><p className="break-words">{formatRupiah(ctr.depositAmount)}</p></div>
                  <div className="col-span-2"><p className="text-xs text-slate-500">Siklus pembayaran</p><p>{ctr.billingCycle}</p></div>
                </div>
                <div className="border-t border-slate-100 pt-3">{actions(ctr)}</div>
              </article>;
            })}
          </div>
          <div className="hidden lg:block bg-white border border-slate-200 rounded-xl overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-6">Penghuni</th>
                  <th className="py-3 px-4">Properti & Kamar</th>
                  <th className="py-3 px-4">Periode Kontrak</th>
                  <th className="py-3 px-4">Siklus Tagih</th>
                  <th className="py-3 px-4 text-right">Sewa / Bulan</th>
                  <th className="py-3 px-4 text-right">Uang Jaminan</th>
                  <th className="py-3 px-4">Status</th><th className="py-3 px-4">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredContracts.map((ctr) => {
                  const tenant = tenants.find((t) => t.id === ctr.tenantId);
                  const prop = properties.find((p) => p.id === ctr.propertyId);
                  const room = rooms.find((r) => r.id === ctr.roomId);

                  return (
                    <tr key={ctr.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3.5 px-6 font-semibold text-slate-900 whitespace-nowrap">
                        {tenant?.fullName || '-'}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-600 whitespace-nowrap">
                        {prop?.name || '-'} · Kamar {room?.roomNumber || '-'}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs text-slate-600 whitespace-nowrap">
                        {formatTanggalIndo(ctr.startDate)} — {formatTanggalIndo(ctr.endDate)}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-700 whitespace-nowrap">
                        {ctr.billingCycle}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                        {formatRupiah(ctr.monthlyRent)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                        {formatRupiah(ctr.depositAmount)}
                      </td>
                      <td className="py-3.5 px-4">{status(ctr)}</td>
                      <td className="py-3.5 px-4 min-w-[180px]">{actions(ctr)}</td>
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
        title={editId?"Edit / Perpanjang Kontrak":"Buat Kontrak Sewa Baru"}
        subtitle="Kontrak aktif menjadi dasar pembuatan tagihan bulanan otomatis."
      >
        <form onSubmit={handleCreateContract} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Pilih Penghuni
            </label>
            <select
              required
              disabled={Boolean(editId)}
              value={editId?tenantId:eligibleTenants.some(t=>t.id===tenantId)?tenantId:eligibleTenants[0]?.id || ''}
              onChange={(e) => setTenantId(e.target.value)}
              className="w-full h-10 px-3 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-900"
            >
              {(editId?tenants.filter(t=>t.id===tenantId):eligibleTenants).map((t) => {
                const room = rooms.find((r) => r.id === t.roomId);
                return (
                  <option key={t.id} value={t.id}>
                    {t.fullName} — Kamar {room?.roomNumber || '-'}
                  </option>
                );
              })}
            </select>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Tanggal Mulai
              </label>
              <input
                type="date"
                required
                disabled={Boolean(editId)}
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full h-10 px-3 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Tanggal Berakhir
              </label>
              <input
                type="date"
                required
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full h-10 px-3 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-900"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Siklus Pembayaran
              </label>
              <select
                value={billingCycle}
                onChange={(e) => setBillingCycle(e.target.value as ContractBillingCycle)}
                className="w-full h-10 px-3 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-900"
              >
                <option value="Bulanan">Bulanan</option>
                <option value="3 Bulanan">3 Bulanan</option>
                <option value="Tahunan">Tahunan</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Uang Jaminan / Deposit (Rp)
              </label>
              <input
                type="number"
                required
                min={0}
                step={100000}
                value={depositAmount}
                onChange={(e) => setDepositAmount(e.target.value)}
                className="w-full h-10 px-3 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-900"
              />
            </div>
          </div>

          {editId && <div><label className="block text-xs font-semibold">Tarif per bulan (Rp)</label><input type="number" min={1} max={100000000} required value={monthlyRent} onChange={e=>setMonthlyRent(e.target.value)} className="w-full border rounded-lg p-2"/></div>}
          {editId && <p className="text-xs text-slate-500">Kontrak dengan tagihan hanya dapat diperpanjang. Koreksi tanggal mulai: hapus kontrak tanpa tagihan, kemudian buat ulang.</p>}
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
              Simpan Kontrak
            </button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
