'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  CalendarPlus,
  FileCheck2,
  MessageCircle,
  ReceiptText,
  Wallet,
} from 'lucide-react';
import { useKosKu } from '@/components/KosKuProvider';
import { PageHeader } from '@/components/ui/PageHeader';
import { StatusText } from '@/components/ui/StatusText';
import { ModalDialog } from '@/components/ui/ModalDialog';
import { EmptyState } from '@/components/ui/EmptyState';
import {
  buildWhatsappHref,
  formatRupiah,
  formatTanggalIndo,
} from '@/lib/format';
import { Invoice, InvoiceStatus, PaymentMethod } from '@/lib/types';

import { todayWita } from '@/lib/transaction-utils';
import { hasLegacyBilling, canCancelInvoice } from '@/lib/billing-schedule';

export default function TagihanPage() {
  const {
    properties,
    rooms,
    tenants,
    invoices,
    cancelledInvoices, cancelInvoice, showToast,
    payments,
    generateMonthlyInvoices,
    recordPayment,
  } = useKosKu();

  const whatsappEnabled=process.env.NEXT_PUBLIC_APP_ENV==='production';
  const copyReminder=async(text:string)=>{try{await navigator.clipboard.writeText(text);showToast('Pesan disalin. Pengiriman WhatsApp tidak aktif di staging.','info');}catch{showToast('Gagal menyalin pesan. Periksa izin clipboard browser.','error');}};
  const [statusFilter, setStatusFilter] = useState<'semua' | InvoiceStatus>('semua');
  const [propertyFilter, setPropertyFilter] = useState('semua');

  const [genModalOpen, setGenModalOpen] = useState(false);
  const [cancelTarget,setCancelTarget]=useState<Invoice|null>(null);
  const [cancelReason,setCancelReason]=useState('');
  const [cancelBusy,setCancelBusy]=useState(false);
  const [legacyOnly,setLegacyOnly]=useState(false);
  const allInvoices=useMemo(()=>[...invoices,...cancelledInvoices],[invoices,cancelledInvoices]);
  const legacyCount=invoices.filter(i=>hasLegacyBilling([i])).length;
  const canCancel=(i:Invoice)=>process.env.NEXT_PUBLIC_APP_ENV==='staging'&&canCancelInvoice(i.status,payments.some(p=>p.invoiceId===i.id));
  const openCancel=(i:Invoice)=>{setCancelReason('');setCancelTarget(i);};
  const submitCancel=async(e:React.FormEvent)=>{e.preventDefault();if(!cancelTarget||cancelBusy)return;setCancelBusy(true);try{await cancelInvoice(cancelTarget.id,cancelReason);setCancelTarget(null);}catch(err){showToast(err instanceof Error?err.message:'Pembatalan gagal.','error');}finally{setCancelBusy(false);}};
  const [generating,setGenerating]=useState(false);
  const generatingRef=React.useRef(false);

  const paymentInFlight = React.useRef(false);
  const [paymentSubmitting, setPaymentSubmitting] = useState(false);
  const [payingInvoice, setPayingInvoice] = useState<Invoice | null>(null);
  const [payMethod, setPayMethod] = useState<PaymentMethod>('Transfer BCA');
  const [payDate, setPayDate] = useState(() => todayWita());
  const [payGuardName, setPayGuardName] = useState('');
  const [payNotes, setPayNotes] = useState('');

  const filteredInvoices = useMemo(() => {
    return allInvoices.filter((inv) => {
      if(legacyOnly&&(inv.status==='dibatalkan'||!hasLegacyBilling([inv])))return false;
      if (statusFilter !== 'semua' && inv.status !== statusFilter) return false;
      if (propertyFilter !== 'semua' && inv.propertyId !== propertyFilter) return false;
      return true;
    });
  }, [allInvoices, statusFilter, propertyFilter,legacyOnly]);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if(generatingRef.current)return;
    generatingRef.current=true;setGenerating(true);
    try{await generateMonthlyInvoices();setGenModalOpen(false);}finally{generatingRef.current=false;setGenerating(false);}
  };

  const openPayModal = (inv: Invoice) => {
    const prop = properties.find((p) => p.id === inv.propertyId);
    setPayingInvoice(inv);
    setPayDate(todayWita());
    setPayMethod('Transfer BCA');
    setPayGuardName(prop?.guardName || '');
    setPayNotes(`Pelunasan tagihan ${inv.period}`);
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payingInvoice || paymentInFlight.current) return;
    paymentInFlight.current = true;
    setPaymentSubmitting(true);
    try {
      await recordPayment(
      payingInvoice,
      payMethod,
      payDate,
      payMethod === 'Tunai Penjaga' ? payGuardName : undefined,
      payNotes
    );
      setPayingInvoice(null);
    } catch {
      // Provider displays the transaction error and refreshes account data.
      setPayingInvoice(null);
    } finally {
      paymentInFlight.current = false;
      setPaymentSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Tagihan Sewa Individual"
        description="Tagihan berdasarkan tanggal awal sewa, siklus kontrak dan jatuh tempo masing-masing penghuni."
        actions={
          <button
            type="button"
            onClick={() => setGenModalOpen(true)}
            className="inline-flex items-center gap-2 h-10 px-4 text-sm font-semibold text-white bg-[#0B1E3B] hover:bg-blue-900 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <CalendarPlus className="w-4 h-4 shrink-0" />
            <span>Periksa & Terbitkan Tagihan</span>
          </button>
        }
      />

      {!whatsappEnabled&&<p className="rounded-lg border border-blue-200 bg-blue-50 p-3 text-sm text-blue-900">Mode staging: pengiriman WhatsApp ke penghuni dinonaktifkan. Gunakan Salin Pesan untuk memeriksa isi pengingat.</p>}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg max-w-full w-fit overflow-x-auto">
          {(
            [
              { value: 'semua', label: 'Semua' },
              { value: 'belum_bayar', label: 'Belum Bayar' },
              { value: 'jatuh_tempo', label: 'Jatuh Tempo' },
              { value: 'lunas', label: 'Lunas' },
              { value: 'dibatalkan', label: 'Dibatalkan' },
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

        <select
          value={propertyFilter}
          onChange={(e) => setPropertyFilter(e.target.value)}
          aria-label="Filter properti tagihan"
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

      {legacyCount>0 && <div className="p-3 border border-amber-200 rounded-lg text-sm text-amber-900 bg-amber-50"><p>{legacyCount} tagihan lama perlu ditinjau. Tagihan baru untuk kontrak terkait ditahan sampai periode dapat dipastikan. Tagihan lunas tidak boleh dibatalkan.</p><button type="button" className="underline mt-1" onClick={()=>{setLegacyOnly(v=>!v);setStatusFilter('semua');}}>{legacyOnly?'Tampilkan semua':'Tinjau tagihan lama'}</button></div>}
      {filteredInvoices.length === 0 ? (
        <EmptyState
          icon={ReceiptText}
          title="Belum Ada Tagihan Sesuai Filter"
          description="Gunakan tombol Periksa & Terbitkan Tagihan untuk menerbitkan tagihan bulanan bagi seluruh kontrak aktif."
        />
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="md:hidden divide-y divide-slate-200">
            {filteredInvoices.map(inv => {
              const tenant = tenants.find(t => t.id === inv.tenantId);
              const prop = properties.find(p => p.id === inv.propertyId);
              const room = rooms.find(r => r.id === inv.roomId);
              const linkedPay = payments.find(p => p.invoiceId === inv.id);
              const waMessage = `Halo Kak ${tenant?.fullName || ''}, berikut tagihan sewa ${prop?.name || ''} kamar ${room?.roomNumber || ''} periode ${inv.period} sejumlah ${formatRupiah(inv.totalAmount)} (jatuh tempo ${formatTanggalIndo(inv.dueDate)}). Terima kasih.`;
              return <article key={inv.id} className="p-4 space-y-3">
                <div className="flex flex-wrap justify-between gap-2">
                  <span className="text-xs text-slate-500">{inv.invoiceNumber}</span>
                  {inv.status === 'dibatalkan' ? <StatusText label="Dibatalkan" tone="neutral"/> : inv.status === 'lunas' ? <StatusText label="Lunas" tone="success" /> : inv.status === 'jatuh_tempo' ? <StatusText label="Jatuh Tempo" tone="danger" /> : <StatusText label="Belum Bayar" tone="warning" />}
                </div>
                <div><p className="font-semibold">{tenant?.fullName || '-'}</p><p className="text-sm text-slate-500">{prop?.name || '-'} · Kamar {room?.roomNumber || '-'}</p></div>
                <div className="text-sm text-slate-600">{inv.period} · Jatuh tempo {formatTanggalIndo(inv.dueDate)}</div>
                <p className="text-lg font-semibold">{formatRupiah(inv.totalAmount)}</p>
                {inv.extraAmount > 0 && <p className="text-xs text-slate-500">Tambahan {formatRupiah(inv.extraAmount)}</p>}
                <div className="flex flex-wrap gap-3 items-center">
                  {inv.status==='dibatalkan' ? <span className="text-xs text-slate-500">Alasan: {inv.cancelReason} · {inv.cancelledAt?formatTanggalIndo(new Date(inv.cancelledAt.seconds*1000).toISOString().slice(0,10)):'-'}</span> : inv.status === 'lunas' ? (linkedPay ? <Link className="text-sm font-semibold text-blue-900" href={`/kwitansi?receipt=${encodeURIComponent(linkedPay.receiptNumber)}`}>Kwitansi</Link> : <span className="text-xs text-amber-700">Pembayaran belum tercatat</span>) : <>
                    {canCancel(inv)&&<button type="button" className="text-sm text-red-700 underline" onClick={()=>openCancel(inv)}>Koreksi / Batalkan</button>}
                    <button type="button" onClick={() => openPayModal(inv)} className="px-4 py-2 rounded-lg bg-[#0B1E3B] text-white text-sm font-semibold">Catat Bayar</button>
                    {!whatsappEnabled?<button type="button" onClick={()=>copyReminder(waMessage)} className="text-sm font-semibold text-blue-900 underline">Salin Pesan</button>:tenant?.phone&&<a href={buildWhatsappHref(tenant.phone, waMessage)} target="_blank" rel="noopener noreferrer" className="text-sm font-semibold text-emerald-700">WhatsApp</a>}
                  </>}
                </div>
              </article>;
            })}
          </div>
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-6">No. Tagihan</th>
                  <th className="py-3 px-4">Penghuni & Kamar</th>
                  <th className="py-3 px-4">Periode</th>
                  <th className="py-3 px-4">Jatuh Tempo</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Total Tagihan</th>
                  <th className="py-3 px-6 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredInvoices.map((inv) => {
                  const tenant = tenants.find((t) => t.id === inv.tenantId);
                  const prop = properties.find((p) => p.id === inv.propertyId);
                  const room = rooms.find((r) => r.id === inv.roomId);
                  const linkedPay = payments.find((p) => p.invoiceId === inv.id);
                  const waMessage = `Halo Kak ${tenant?.fullName || ''}, berikut tagihan sewa ${prop?.name || ''} kamar ${room?.roomNumber || ''} periode ${inv.period} sejumlah ${formatRupiah(inv.totalAmount)} (jatuh tempo ${formatTanggalIndo(inv.dueDate)}). Terima kasih.`;

                  return (
                    <tr key={inv.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3.5 px-6 font-mono text-xs text-slate-700 whitespace-nowrap">
                        {inv.invoiceNumber}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="font-semibold text-slate-900">
                          {tenant?.fullName || '-'}
                        </div>
                        <div className="text-xs text-slate-500">
                          {prop?.name || '-'} · Kamar {room?.roomNumber || '-'}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-700 whitespace-nowrap">
                        {inv.period}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs text-slate-600 whitespace-nowrap">
                        {formatTanggalIndo(inv.dueDate)}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {inv.status==='dibatalkan' ? <StatusText label="Dibatalkan" tone="neutral"/> : inv.status === 'lunas' ? (
                          <StatusText label="Lunas" tone="success" />
                        ) : inv.status === 'jatuh_tempo' ? (
                          <StatusText label="Jatuh Tempo" tone="danger" />
                        ) : (
                          <StatusText label="Belum Bayar" tone="warning" />
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                        <div className="font-semibold text-slate-900">
                          {formatRupiah(inv.totalAmount)}
                        </div>
                        {inv.extraAmount > 0 && (
                          <div className="text-[11px] text-slate-500">
                            Tambahan {formatRupiah(inv.extraAmount)}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-6 text-right whitespace-nowrap">
                        {inv.status==='dibatalkan' ? <span className="text-xs text-slate-500 whitespace-normal">Alasan: {inv.cancelReason} · {inv.cancelledAt?formatTanggalIndo(new Date(inv.cancelledAt.seconds*1000).toISOString().slice(0,10)):'-'}</span> : inv.status === 'lunas' ? (
                          <Link
                            href={
                              linkedPay
                                ? `/kwitansi?receipt=${encodeURIComponent(linkedPay.receiptNumber)}`
                                : '/kwitansi'
                            }
                            className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-900 hover:underline"
                          >
                            <FileCheck2 className="w-3.5 h-3.5" />
                            <span>Kwitansi</span>
                          </Link>
                        ) : (
                          <div className="inline-flex items-center gap-3">
                            {canCancel(inv)&&<button type="button" className="text-xs text-red-700 underline" onClick={()=>openCancel(inv)}>Koreksi / Batalkan</button>}
                            {!whatsappEnabled?<button type="button" onClick={()=>copyReminder(waMessage)} className="text-xs font-semibold text-blue-900 underline">Salin Pesan</button>:tenant?.phone && (
                              <a
                                href={buildWhatsappHref(tenant.phone, waMessage)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:text-emerald-800"
                              >
                                <MessageCircle className="w-3.5 h-3.5" />
                                <span>WA</span>
                              </a>
                            )}
                            <button
                              type="button"
                              onClick={() => openPayModal(inv)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#0B1E3B] hover:bg-blue-900 rounded-md transition-colors"
                            >
                              <Wallet className="w-3.5 h-3.5" />
                              <span>Catat Bayar</span>
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Generate Monthly Invoices Modal */}
      <ModalDialog
        open={genModalOpen}
        onClose={() => setGenModalOpen(false)}
        title="Terbitkan Tagihan Sewa Individual"
        subtitle="Periksa jadwal kontrak masing-masing penghuni. Tagihan muncul mulai H-7 sebelum jatuh tempo."
      >
        <form onSubmit={handleGenerate} className="space-y-4">
          <div className="text-sm text-slate-600 space-y-2">
            <p>Tanggal pemeriksaan (WITA): {formatTanggalIndo(todayWita())}</p>
            <p>Jatuh tempo mengikuti tanggal mulai kontrak. Nominal dihitung untuk siklus 1, 3, atau 12 bulan yang tercakup penuh dalam kontrak.</p>
            <p>Tagihan lama dengan periode ambigu harus diperiksa sebelum tagihan baru dibuat. Tidak ada penghapusan atau perubahan tagihan lama.</p>
            <p>Penjadwal server belum diaktifkan; gunakan tombol ini untuk menerbitkan tagihan yang memenuhi syarat.</p>
          </div>
          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => setGenModalOpen(false)}
              className="h-10 px-4 text-sm font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit" disabled={generating}
              className="h-10 px-5 text-sm font-semibold text-white bg-[#0B1E3B] hover:bg-blue-900 rounded-lg"
            >
              {generating?'Memeriksa...':'Terbitkan Tagihan'}
            </button>
          </div>
        </form>
      </ModalDialog>

      <ModalDialog open={Boolean(cancelTarget)} onClose={()=>{if(!cancelBusy)setCancelTarget(null);}} title="Koreksi / Batalkan Tagihan" subtitle={cancelTarget?cancelTarget.invoiceNumber:undefined}>
        <form onSubmit={submitCancel} className="space-y-3">
          <p className="text-sm text-slate-600">Tagihan asli tetap tersimpan dan dikeluarkan dari piutang. Jika kontrak masih valid, gunakan Periksa &amp; Terbitkan Tagihan untuk membuat tagihan pengganti sesuai jadwal.</p>
          <label className="block text-xs font-semibold">Alasan pembatalan (wajib)</label>
          <textarea required minLength={5} maxLength={200} value={cancelReason} onChange={e=>setCancelReason(e.target.value)} className="w-full border rounded-lg p-2" />
          <button type="submit" disabled={cancelBusy} className="w-full bg-red-700 text-white rounded-lg p-2">{cancelBusy?'Memproses...':'Konfirmasi Pembatalan'}</button>
        </form>
      </ModalDialog>
      {/* Record Payment Modal */}
      <ModalDialog
        open={Boolean(payingInvoice)}
        onClose={() => setPayingInvoice(null)}
        title="Catat Pelunasan Tagihan"
        subtitle={
          payingInvoice
            ? `${payingInvoice.invoiceNumber} — Total ${formatRupiah(payingInvoice.totalAmount)}`
            : undefined
        }
      >
        <form onSubmit={handleRecordPayment} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Metode Pembayaran Diterima
            </label>
            <select
              value={payMethod}
              onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
              className="w-full h-10 px-3 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-900"
            >
              <option value="Transfer BCA">Transfer BCA</option>
              <option value="Transfer Mandiri">Transfer Mandiri</option>
              <option value="QRIS">QRIS</option>
              <option value="Tunai Penjaga">Tunai Penjaga (Otomatis masuk Kas Penjaga)</option>
            </select>
          </div>

          {payMethod === 'Tunai Penjaga' && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Nama Penjaga Penerima Tunai
              </label>
              <input
                type="text"
                required
                maxLength={80}
                value={payGuardName}
                onChange={(e) => setPayGuardName(e.target.value)}
                className="w-full h-10 px-3 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-900"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Tanggal Diterima
            </label>
            <input
              type="date"
              required
              value={payDate}
              onChange={(e) => setPayDate(e.target.value)}
              className="w-full h-10 px-3 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-900"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Catatan Pembayaran
            </label>
            <input
              type="text"
              maxLength={200}
              value={payNotes}
              onChange={(e) => setPayNotes(e.target.value)}
              className="w-full h-10 px-3 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-900"
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => setPayingInvoice(null)}
              className="h-10 px-4 text-sm font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={paymentSubmitting}
              className="h-10 px-5 text-sm font-semibold text-white bg-[#0B1E3B] hover:bg-blue-900 rounded-lg"
            >
              Simpan Pelunasan & Terbitkan Kwitansi
            </button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
