import type { Metadata } from 'next';
import { Plus_Jakarta_Sans, JetBrains_Mono } from 'next/font/google';
import './globals.css';
import { AppErrorBoundary } from '@/components/AppErrorBoundary';
import { KosKuProvider } from '@/components/KosKuProvider';
import { DashboardShell } from '@/components/DashboardShell';

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-plus-jakarta',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-jetbrains-mono',
});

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
    <html lang="id" className={`${plusJakarta.variable} ${jetbrainsMono.variable}`}>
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
