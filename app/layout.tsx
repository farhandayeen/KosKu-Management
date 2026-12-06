import type { Metadata } from 'next';
import './globals.css';
import { AppErrorBoundary } from '@/components/AppErrorBoundary';
import { KosKuProvider } from '@/components/KosKuProvider';
import { DashboardShell } from '@/components/DashboardShell';

export const metadata: Metadata = {
  title: 'KosKu — Manajemen Kos & Properti SaaS',
  description:
    'Platform SaaS manajemen rumah kos Indonesia untuk pengelolaan properti, kamar, penghuni, kontrak, tagihan otomatis, kwitansi PDF, dan laporan keuangan.',
  openGraph: {
    title: 'KosKu — Manajemen Kos & Properti SaaS',
    description:
      'Platform SaaS manajemen rumah kos Indonesia untuk pengelolaan properti, kamar, penghuni, kontrak, tagihan otomatis, kwitansi PDF, dan laporan keuangan.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'KosKu — Manajemen Kos & Properti SaaS',
    description:
      'Platform SaaS manajemen rumah kos Indonesia untuk pengelolaan properti, kamar, penghuni, kontrak, tagihan otomatis, kwitansi PDF, dan laporan keuangan.',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <body suppressHydrationWarning className="min-h-screen bg-slate-50 text-slate-900">
        <AppErrorBoundary>
          <KosKuProvider>
            <DashboardShell>{children}</DashboardShell>
          </KosKuProvider>
        </AppErrorBoundary>
      </body>
    </html>
  );
}
