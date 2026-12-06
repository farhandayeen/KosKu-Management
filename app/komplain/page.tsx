'use client';

import React, { useMemo, useState } from 'react';
import { MessageSquareWarning, Plus } from 'lucide-react';
import { useKosKu } from '@/components/KosKuProvider';
import { PageHeader } from '@/components/ui/PageHeader';
import { StatusText } from '@/components/ui/StatusText';
import { ModalDialog } from '@/components/ui/ModalDialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { formatTanggalIndo } from '@/lib/format';
import {
  Complaint,
  ComplaintCategory,
  ComplaintPriority,
  ComplaintStatus,
  FIELD_LIMITS,
} from '@/lib/types';

export default function KomplainPage() {
  const {
    properties,
    rooms,
    tenants,
    complaints,
    addComplaint,
    updateComplaintStatus,
  } = useKosKu();

  const [statusFilter, setStatusFilter] = useState<'semua' | ComplaintStatus>('semua');
  const [createOpen, setCreateOpen] = useState(false);

  const [tenantId, setTenantId] = useState(tenants[0]?.id || '');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ComplaintCategory>('AC & Listrik');
  const [priority, setPriority] = useState<ComplaintPriority>('sedang');

  const [resolvingTicket, setResolvingTicket] = useState<Complaint | null>(null);
  const [resolutionText, setResolutionText] = useState('');

  const filteredComplaints = useMemo(
    () =>
      complaints.filter(
        (c) => statusFilter === 'semua' || c.status === statusFilter
      ),
    [complaints, statusFilter]
  );

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const tenant = tenants.find((t) => t.id === (tenantId || tenants[0]?.id));
    if (!tenant || !title.trim()) return;
    const prop = properties.find((p) => p.id === tenant.propertyId);

    await addComplaint({
      propertyId: tenant.propertyId,
      roomId: tenant.roomId,
      tenantId: tenant.id,
      title: title.trim(),
      category,
      priority,
      status: 'baru',
      assignedGuard: prop?.guardName || 'Penjaga Kos',
      resolutionNotes: '',
      createdDate: '2026-12-06',
    });

    setTitle('');
    setCreateOpen(false);
  };

  const handleResolveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resolvingTicket) return;
    await updateComplaintStatus(
      resolvingTicket.id,
      'selesai',
      resolutionText.trim() || 'Perbaikan selesai ditangani penjaga.'
    );
    setResolvingTicket(null);
    setResolutionText('');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Komplain & Perbaikan Penghuni"
        description="Kelola laporan kerusakan kamar, tugaskan penjaga kos, dan pantau penyelesaian tiket."
        actions={
          <button
            type="button"
            onClick={() => {
              if (!tenantId && tenants[0]) setTenantId(tenants[0].id);
              setCreateOpen(true);
            }}
            disabled={tenants.length === 0}
            className="inline-flex items-center gap-2 h-10 px-4 text-sm font-semibold text-white bg-[#0B1E3B] hover:bg-blue-900 rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>Buat Tiket Komplain</span>
          </button>
        }
      />

      <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg w-fit overflow-x-auto">
        {(
          [
            { value: 'semua', label: 'Semua Tiket' },
            { value: 'baru', label: 'Baru' },
            { value: 'diproses', label: 'Diproses' },
            { value: 'selesai', label: 'Selesai' },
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

      {filteredComplaints.length === 0 ? (
        <EmptyState
          icon={MessageSquareWarning}
          title="Tidak Ada Tiket Komplain"
          description="Semua keluhan penghuni pada status ini telah tertangani."
        />
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
          {filteredComplaints.map((item) => {
            const tenant = tenants.find((t) => t.id === item.tenantId);
            const prop = properties.find((p) => p.id === item.propertyId);
            const room = rooms.find((r) => r.id === item.roomId);

            return (
              <div
                key={item.id}
                className="p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-2 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="font-medium text-slate-700">{item.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      Prioritas{' '}
                      <strong
                        className={
                          item.priority === 'tinggi'
                            ? 'text-red-700'
                            : item.priority === 'sedang'
                            ? 'text-amber-700'
                            : 'text-slate-700'
                        }
                      >
                        {item.priority === 'tinggi'
                          ? 'Tinggi'
                          : item.priority === 'sedang'
                          ? 'Sedang'
                          : 'Rendah'}
                      </strong>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">{formatTanggalIndo(item.createdDate)}</span>
                  </div>

                  <h3 className="text-base font-semibold text-slate-900">{item.title}</h3>

                  <p className="text-xs text-slate-600">
                    Pelapor: {tenant?.fullName || '-'} · {prop?.name || '-'} (Kamar{' '}
                    {room?.roomNumber || '-'}) · Penanggung Jawab: {item.assignedGuard}
                  </p>

                  {item.resolutionNotes && (
                    <p className="text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 mt-2">
                      Tindak lanjut: {item.resolutionNotes}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  {item.status === 'selesai' ? (
                    <StatusText label="Selesai" tone="success" />
                  ) : item.status === 'diproses' ? (
                    <StatusText label="Diproses" tone="warning" />
                  ) : (
                    <StatusText label="Baru" tone="danger" />
                  )}

                  {item.status === 'baru' && (
                    <button
                      type="button"
                      onClick={() =>
                        updateComplaintStatus(
                          item.id,
                          'diproses',
                          `Ditugaskan ke ${item.assignedGuard}`
                        )
                      }
                      className="px-3 py-1.5 text-xs font-semibold text-[#0B1E3B] border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap"
                    >
                      Proses Tiket
                    </button>
                  )}

                  {item.status !== 'selesai' && (
                    <button
                      type="button"
                      onClick={() => {
                        setResolvingTicket(item);
                        setResolutionText(item.resolutionNotes || '');
                      }}
                      className="px-3 py-1.5 text-xs font-semibold text-white bg-[#0B1E3B] hover:bg-blue-900 rounded-lg whitespace-nowrap"
                    >
                      Tandai Selesai
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create Complaint Modal */}
      <ModalDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Buat Tiket Komplain Penghuni"
        subtitle="Catat kendala fasilitas agar segera ditangani penjaga atau teknisi."
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Penghuni & Kamar
            </label>
            <select
              required
              value={tenantId || tenants[0]?.id || ''}
              onChange={(e) => setTenantId(e.target.value)}
              className="w-full h-10 px-3 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-900"
            >
              {tenants.map((t) => {
                const room = rooms.find((r) => r.id === t.roomId);
                return (
                  <option key={t.id} value={t.id}>
                    {t.fullName} — Kamar {room?.roomNumber || '-'}
                  </option>
                );
              })}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Ringkasan Keluhan
            </label>
            <input
              type="text"
              required
              maxLength={FIELD_LIMITS.COMPLAINT_TITLE_MAX}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Contoh: Lampu kamar mandi berkedip"
              className="w-full h-10 px-3 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-900"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Kategori
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ComplaintCategory)}
                className="w-full h-10 px-3 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-900"
              >
                <option value="AC & Listrik">AC & Listrik</option>
                <option value="Air & Pipa">Air & Pipa</option>
                <option value="WiFi">WiFi</option>
                <option value="Kebersihan">Kebersihan</option>
                <option value="Keamanan">Keamanan</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Prioritas
              </label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as ComplaintPriority)}
                className="w-full h-10 px-3 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-900"
              >
                <option value="rendah">Rendah</option>
                <option value="sedang">Sedang</option>
                <option value="tinggi">Tinggi</option>
              </select>
            </div>
          </div>

          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="h-10 px-4 text-sm font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              className="h-10 px-5 text-sm font-semibold text-white bg-[#0B1E3B] hover:bg-blue-900 rounded-lg"
            >
              Simpan Tiket
            </button>
          </div>
        </form>
      </ModalDialog>

      {/* Resolve Modal */}
      <ModalDialog
        open={Boolean(resolvingTicket)}
        onClose={() => setResolvingTicket(null)}
        title="Selesaikan Tiket Komplain"
        subtitle={resolvingTicket?.title}
      >
        <form onSubmit={handleResolveSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Catatan Penyelesaian
            </label>
            <textarea
              rows={3}
              required
              maxLength={FIELD_LIMITS.RESOLUTION_MAX}
              value={resolutionText}
              onChange={(e) => setResolutionText(e.target.value)}
              placeholder="Contoh: Teknisi telah mengganti kapasitor AC dan unit kembali dingin."
              className="w-full p-3 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-900"
            />
          </div>
          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => setResolvingTicket(null)}
              className="h-10 px-4 text-sm font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              className="h-10 px-5 text-sm font-semibold text-white bg-[#0B1E3B] hover:bg-blue-900 rounded-lg"
            >
              Tandai Selesai
            </button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
