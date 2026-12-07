'use client';

import React, { useMemo, useState } from 'react';
import { Copy, MessageCircle } from 'lucide-react';
import { useKosKu } from '@/components/KosKuProvider';
import { PageHeader } from '@/components/ui/PageHeader';
import { StatusText } from '@/components/ui/StatusText';
import {
  buildWhatsappHref,
  formatRupiah,
  formatTanggalIndo,
} from '@/lib/format';

const DEFAULT_TEMPLATE =
  'Halo Kak {nama}, ini pengingat tagihan sewa {properti} kamar {kamar} periode {periode} sebesar {nominal} (jatuh tempo {jatuh_tempo}). Mohon konfirmasi setelah melakukan transfer. Terima kasih.';

export default function WhatsappPage() {
  const {
    properties,
    rooms,
    tenants,
    invoices,
    whatsappLogs,
    addWhatsappLog,
    showToast,
  } = useKosKu();

  const whatsappEnabled=process.env.NEXT_PUBLIC_APP_ENV==='production';
  const [template, setTemplate] = useState(DEFAULT_TEMPLATE);

  const unpaidInvoices = useMemo(
    () => invoices.filter((inv) => inv.status !== 'lunas'),
    [invoices]
  );

  const formatMessage = (invId: string): string => {
    const inv = invoices.find((i) => i.id === invId);
    if (!inv) return '';
    const tenant = tenants.find((t) => t.id === inv.tenantId);
    const prop = properties.find((p) => p.id === inv.propertyId);
    const room = rooms.find((r) => r.id === inv.roomId);

    return template
      .replaceAll('{nama}', tenant?.fullName || 'Penghuni')
      .replaceAll('{properti}', prop?.name || 'Kos')
      .replaceAll('{kamar}', room?.roomNumber || '-')
      .replaceAll('{periode}', inv.period)
      .replaceAll('{nominal}', formatRupiah(inv.totalAmount))
      .replaceAll('{jatuh_tempo}', formatTanggalIndo(inv.dueDate));
  };

  const handleCopy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast('Pesan pengingat berhasil disalin ke clipboard.', 'info');
    } catch {
      showToast('Gagal menyalin pesan ke clipboard.', 'error');
    }
  };

  return (
    <div className="space-y-8">
      <PageHeader
        title="Pengingat Tagihan WhatsApp"
        description="Sesuaikan template pesan pengingat berbahasa Indonesia dan kirim langsung ke WhatsApp penghuni yang belum melunasi tagihan."
      />

      {!whatsappEnabled&&<p className="rounded-lg border border-blue-200 bg-blue-50 p-3 text-sm text-blue-900">Mode staging: pengiriman WhatsApp dinonaktifkan untuk melindungi penghuni sungguhan. Gunakan Salin Pesan untuk menguji template. Tidak diperlukan perubahan langganan.</p>}
      {/* Template Customizer */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <h2 className="text-base font-semibold text-slate-900">
            Template Pesan Pengingat
          </h2>
          <button
            type="button"
            onClick={() => setTemplate(DEFAULT_TEMPLATE)}
            className="text-xs font-semibold text-blue-900 hover:underline self-start sm:self-auto"
          >
            Kembalikan Template Bawaan
          </button>
        </div>
        <textarea
          rows={3}
          value={template}
          onChange={(e) => setTemplate(e.target.value)}
          className="w-full p-3 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-900"
        />
        <p className="text-xs text-slate-500">
          Variabel tersedia:{' '}
          <span className="font-mono text-slate-700">
            {'{nama}'}, {'{properti}'}, {'{kamar}'}, {'{periode}'}, {'{nominal}'},{' '}
            {'{jatuh_tempo}'}
          </span>
        </p>
      </section>

      {/* Queue of Unpaid Tenants */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h2 className="text-base font-semibold text-slate-900">
            Antrean Pengingat Tagihan ({unpaidInvoices.length})
          </h2>
        </div>

        <div className="divide-y divide-slate-200">
          {unpaidInvoices.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-500">
              Tidak ada tagihan tertunggak atau belum bayar saat ini.
            </p>
          ) : (
            unpaidInvoices.map((inv) => {
              const tenant = tenants.find((t) => t.id === inv.tenantId);
              const prop = properties.find((p) => p.id === inv.propertyId);
              const room = rooms.find((r) => r.id === inv.roomId);
              const renderedMsg = formatMessage(inv.id);

              return (
                <div
                  key={inv.id}
                  className="p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5"
                >
                  <div className="space-y-2 flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="font-semibold text-slate-900">
                        {tenant?.fullName || '-'}
                      </span>
                      <span className="text-xs text-slate-500">
                        {prop?.name || '-'} · Kamar {room?.roomNumber || '-'}
                      </span>
                      {inv.status === 'jatuh_tempo' ? (
                        <StatusText label="Jatuh Tempo" tone="danger" />
                      ) : (
                        <StatusText label="Belum Bayar" tone="warning" />
                      )}
                    </div>
                    <p className="text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg p-3 leading-relaxed">
                      {renderedMsg}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleCopy(renderedMsg)}
                      className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>Salin Pesan</span>
                    </button>
                    {!whatsappEnabled?<span className="text-xs text-slate-500">Kirim via WhatsApp (nonaktif di staging)</span>:tenant?.phone && (
                      <a
                        href={buildWhatsappHref(tenant.phone, renderedMsg)}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => {
                          addWhatsappLog({
                            propertyId: inv.propertyId,
                            tenantId: inv.tenantId,
                            invoiceId: inv.id,
                            phone: tenant.phone,
                            messagePreview: renderedMsg.slice(0, 480),
                            sentDate: '2026-12-06',
                          });
                        }}
                        className="inline-flex items-center gap-1.5 h-9 px-4 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg whitespace-nowrap"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>Kirim via WhatsApp</span>
                      </a>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* Sent Reminder History */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h2 className="text-base font-semibold text-slate-900">
            Riwayat Pengiriman Terakhir
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                <th className="py-3 px-6">Tanggal</th>
                <th className="py-3 px-4">Penghuni</th>
                <th className="py-3 px-4">No. Tujuan</th>
                <th className="py-3 px-6">Cuplikan Pesan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {whatsappLogs.map((log) => {
                const tenant = tenants.find((t) => t.id === log.tenantId);
                return (
                  <tr key={log.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-6 font-mono text-xs text-slate-600 whitespace-nowrap">
                      {formatTanggalIndo(log.sentDate)}
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-900 whitespace-nowrap">
                      {tenant?.fullName || '-'}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-600 whitespace-nowrap">
                      {log.phone}
                    </td>
                    <td className="py-3 px-6 text-xs text-slate-600 max-w-md truncate">
                      {log.messagePreview}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
