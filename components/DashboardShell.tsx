'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { AnimatePresence, motion } from 'motion/react';
import {
  Building2,
  BedDouble,
  Users,
  FileSignature,
  ReceiptText,
  Wallet,
  FileCheck2,
  TrendingDown,
  BarChart3,
  Coins,
  MessageSquareWarning,
  MessageCircle,
  CreditCard,
  LayoutDashboard,
  Menu,
  X,
  LogIn,
  LogOut,
  DatabaseZap,
  CheckCircle2,
  AlertCircle,
  Info,
} from 'lucide-react';
import { useKosKu } from '@/components/KosKuProvider';

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

interface NavGroup {
  heading: string;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    heading: 'Operasional Properti',
    items: [
      { href: '/', label: 'Dashboard', icon: LayoutDashboard },
      { href: '/properti', label: 'Properti', icon: Building2 },
      { href: '/kamar', label: 'Manajemen Kamar', icon: BedDouble },
      { href: '/penghuni', label: 'Penghuni', icon: Users },
      { href: '/kontrak', label: 'Kontrak Sewa', icon: FileSignature },
    ],
  },
  {
    heading: 'Keuangan & Penagihan',
    items: [
      { href: '/tagihan', label: 'Tagihan Bulanan', icon: ReceiptText },
      { href: '/pembayaran', label: 'Catatan Pembayaran', icon: Wallet },
      { href: '/kwitansi', label: 'Kwitansi PDF', icon: FileCheck2 },
      { href: '/pengeluaran', label: 'Pengeluaran', icon: TrendingDown },
      { href: '/laporan', label: 'Laporan Keuangan', icon: BarChart3 },
      { href: '/kas-penjaga', label: 'Kas Penjaga', icon: Coins },
    ],
  },
  {
    heading: 'Layanan & Pengaturan',
    items: [
      { href: '/komplain', label: 'Komplain Penghuni', icon: MessageSquareWarning },
      { href: '/whatsapp', label: 'Pengingat WhatsApp', icon: MessageCircle },
      { href: '/langganan', label: 'Langganan', icon: CreditCard },
    ],
  },
];

const ALL_NAV_ITEMS = NAV_GROUPS.flatMap((g) => g.items);

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const {
    user,
    authReady,
    isAuthenticated,
    properties,
    isLoadingData,
    signInWithGoogle,
    signOut,
    seedDemoToFirestore,
    toast,
    dismissToast,
  } = useKosKu();

  const currentNav =
    ALL_NAV_ITEMS.find((item) =>
      item.href === '/' ? pathname === '/' : pathname.startsWith(item.href)
    ) || ALL_NAV_ITEMS[0];

  const renderSidebarLinks = (onNavigate?: () => void) => (
    <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-6" aria-label="Navigasi Utama">
      {NAV_GROUPS.map((group) => (
        <div key={group.heading} className="space-y-1">
          <div className="px-3 pb-1 text-xs font-medium text-slate-400">
            {group.heading}
          </div>
          <div className="space-y-0.5">
            {group.items.map((item) => {
              const Icon = item.icon;
              const isActive =
                item.href === '/'
                  ? pathname === '/'
                  : pathname.startsWith(item.href);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={onNavigate}
                  className={`flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                    isActive
                      ? 'bg-blue-700/40 text-white border border-blue-400/25'
                      : 'text-slate-300 hover:text-white hover:bg-white/5 border border-transparent'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </Link>
              );
            })}
          </div>
        </div>
      ))}
    </nav>
  );

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      {/* Desktop Navy Sidebar */}
      <aside className="no-print hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-[#0B1E3B] text-white border-r border-slate-800/70 z-30">
        <div className="h-16 px-6 flex items-center border-b border-white/10 shrink-0">
          <Link
            href="/"
            className="text-xl font-bold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            KosKu
          </Link>
        </div>

        {renderSidebarLinks()}

        <div className="p-4 border-t border-white/10 shrink-0">
          {!authReady ? (
            <div className="h-10 rounded-lg bg-white/10 animate-pulse" />
          ) : isAuthenticated && user ? (
            <div className="space-y-2.5">
              <div className="min-w-0">
                <p className="text-sm font-medium text-white truncate">
                  {user.displayName || 'Pemilik Kos'}
                </p>
                <p className="text-xs text-slate-300 truncate">{user.email}</p>
              </div>
              <button
                type="button"
                onClick={signOut}
                className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-200 bg-white/10 hover:bg-white/15 rounded-lg transition-colors whitespace-nowrap"
              >
                <LogOut className="w-3.5 h-3.5 shrink-0" />
                <span>Keluar Sesi</span>
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              <p className="text-xs text-slate-300 leading-relaxed">
                Mode Demo Lokal. Masuk dengan Google untuk menyimpan ke Cloud Firestore.
              </p>
              <button
                type="button"
                onClick={signInWithGoogle}
                className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold text-[#0B1E3B] bg-white hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap"
              >
                <LogIn className="w-3.5 h-3.5 shrink-0" />
                <span>Masuk dengan Google</span>
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* Main Content Column */}
      <div className="flex-1 flex flex-col min-w-0 lg:pl-64">
        {/* Top Header Bar */}
        <header className="no-print sticky top-0 z-20 h-14 lg:h-16 bg-white border-b border-slate-200 px-4 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Buka menu navigasi"
              className="lg:hidden inline-flex items-center justify-center w-10 h-10 -ml-2 rounded-lg text-slate-700 hover:bg-slate-100"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <Link
                href="/"
                className="font-semibold text-slate-500 hover:text-slate-900 whitespace-nowrap shrink-0 lg:inline hidden"
              >
                KosKu
              </Link>
              <span className="text-slate-300 lg:inline hidden" aria-hidden="true">
                /
              </span>
              <span className="font-semibold text-slate-900 truncate">
                {currentNav.label}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            {authReady && !isAuthenticated && (
              <div className="hidden sm:flex items-center gap-2 text-xs text-slate-500 whitespace-nowrap">
                <span>Mode Demo</span>
                <span aria-hidden="true">·</span>
                <span>Data Lokal</span>
              </div>
            )}
            {authReady && isAuthenticated && user ? (
              <div className="flex items-center gap-3">
                <div className="hidden sm:block text-right">
                  <p className="text-xs font-semibold text-slate-900 truncate max-w-[160px]">
                    {user.displayName || 'Pemilik Kos'}
                  </p>
                  <p className="text-xs text-slate-500 truncate max-w-[180px]">
                    Cloud Firestore Aktif
                  </p>
                </div>
                <button
                  type="button"
                  onClick={signOut}
                  className="lg:hidden inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap shrink-0"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Keluar</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={signInWithGoogle}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-white bg-[#0B1E3B] hover:bg-blue-900 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <LogIn className="w-3.5 h-3.5 shrink-0" />
                <span>Masuk Google</span>
              </button>
            )}
          </div>
        </header>

        {/* Empty Authenticated Account Helper Banner */}
        {authReady && isAuthenticated && !isLoadingData && properties.length === 0 && (
          <div className="no-print bg-blue-50 border-b border-blue-200 px-4 lg:px-8 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="text-sm text-blue-950">
              <span className="font-semibold">Akun Cloud Firestore Anda masih kosong.</span>{' '}
              <span className="text-blue-800">
                Tambahkan properti pertama Anda atau muat data contoh realistis untuk mulai mencoba.
              </span>
            </div>
            <button
              type="button"
              onClick={seedDemoToFirestore}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#0B1E3B] hover:bg-blue-900 rounded-lg transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
            >
              <DatabaseZap className="w-3.5 h-3.5" />
              <span>Muat Data Contoh ke Akun Saya</span>
            </button>
          </div>
        )}

        {/* Toast Notification */}
        <AnimatePresence>
          {toast && (
            <motion.div
              initial={{ opacity: 0, y: -12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.16 }}
              className="no-print fixed top-16 right-4 lg:right-8 z-50 max-w-sm bg-white border border-slate-200 shadow-lg rounded-xl p-3.5 flex items-start gap-3"
              role="status"
            >
              {toast.type === 'success' && (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              )}
              {toast.type === 'error' && (
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              )}
              {toast.type === 'info' && (
                <Info className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
              )}
              <p className="text-xs font-medium text-slate-800 leading-relaxed flex-1">
                {toast.message}
              </p>
              <button
                type="button"
                onClick={dismissToast}
                aria-label="Tutup notifikasi"
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Page Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 pb-20 lg:pb-10 max-w-[1440px] w-full mx-auto">
          <motion.div
            key={pathname}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
          >
            {children}
          </motion.div>
        </main>
      </div>

      {/* Mobile Bottom Quick Nav (compact <= 56px, respects <=15% sticky cap) */}
      <nav
        aria-label="Navigasi Cepat Seluler"
        className="no-print lg:hidden fixed bottom-0 inset-x-0 h-14 bg-white border-t border-slate-200 grid grid-cols-4 z-20"
      >
        <Link
          href="/"
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
            pathname === '/' ? 'text-[#0B1E3B] font-semibold' : 'text-slate-500'
          }`}
        >
          <LayoutDashboard className="w-4 h-4" />
          <span>Dashboard</span>
        </Link>
        <Link
          href="/kamar"
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
            pathname.startsWith('/kamar') ? 'text-[#0B1E3B] font-semibold' : 'text-slate-500'
          }`}
        >
          <BedDouble className="w-4 h-4" />
          <span>Kamar</span>
        </Link>
        <Link
          href="/tagihan"
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
            pathname.startsWith('/tagihan') ? 'text-[#0B1E3B] font-semibold' : 'text-slate-500'
          }`}
        >
          <ReceiptText className="w-4 h-4" />
          <span>Tagihan</span>
        </Link>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          className="flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-slate-600"
        >
          <Menu className="w-4 h-4" />
          <span>Menu</span>
        </button>
      </nav>

      {/* Mobile Full Slide-Over Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <div className="no-print fixed inset-0 z-50 lg:hidden flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              onClick={() => setMobileMenuOpen(false)}
              className="fixed inset-0 bg-slate-950/50"
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className="relative w-72 max-w-[85vw] bg-[#0B1E3B] text-white flex flex-col h-full z-10"
            >
              <div className="h-14 px-5 flex items-center justify-between border-b border-white/10">
                <span className="text-lg font-bold tracking-tight">KosKu</span>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Tutup menu"
                  className="p-2 text-slate-300 hover:text-white rounded-lg"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              {renderSidebarLinks(() => setMobileMenuOpen(false))}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
