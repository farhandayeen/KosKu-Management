'use client';

import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  signOut as firebaseSignOut,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  getDocsFromServer,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  runTransaction,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
  testConnection,
} from '@/lib/firebase';
import {
  BillingCycleOption,
  Complaint,
  ComplaintStatus,
  Contract,
  Expense,
  FIELD_LIMITS,
  GuardCashTx,
  Invoice,
  Payment,
  PlanId,
  Property,
  Room,
  RoomStatus,
  Tenant,
  UserProfile,
  WhatsappLog,
} from '@/lib/types';
import {
  DEMO_OWNER_ID,
  INITIAL_COMPLAINTS,
  INITIAL_CONTRACTS,
  INITIAL_EXPENSES,
  INITIAL_GUARD_CASH,
  INITIAL_INVOICES,
  INITIAL_PAYMENTS,
  INITIAL_PROPERTIES,
  INITIAL_ROOMS,
  INITIAL_TENANTS,
  INITIAL_WHATSAPP_LOGS,
} from '@/lib/demo-data';

import { invoiceIdentity, effectiveInvoiceStatus, todayWita } from '@/lib/transaction-utils';

import { sampleDocumentId } from '@/lib/transaction-utils';

import { hasActiveContract } from '@/lib/crud-utils';
import { validateContractDates, dueCycles, hasLegacyBilling, overlapsBilledCycle, activeBillingRows, invoiceRevisionKey, canCancelInvoice } from '@/lib/billing-schedule';
function withoutId<T extends { id: string }>(item: T): Omit<T, 'id'> {
  const { id, ...data } = item;
  return data;
}
type PropertyEdit = Pick<Property, 'name' | 'address' | 'city' | 'totalRooms' | 'guardName' | 'guardPhone'>;
type RoomEdit = Pick<Room, 'roomNumber' | 'floor' | 'type' | 'monthlyPrice' | 'facilities'>;
type TenantEdit = Pick<Tenant, 'fullName' | 'phone' | 'nikLast4' | 'occupation' | 'emergencyContact' | 'moveInDate'>;
type ContractEdit = Pick<Contract,'startDate'|'endDate'|'billingCycle'|'monthlyRent'|'depositAmount'>;
interface KosKuContextValue {
  updateContract: (id:string, input:ContractEdit)=>Promise<void>;
  endContract: (id:string)=>Promise<void>;
  removeContract: (id:string)=>Promise<void>;
  updateProperty: (id: string, input: PropertyEdit) => Promise<void>;
  updateRoom: (id: string, input: RoomEdit) => Promise<void>;
  updateTenant: (id: string, input: TenantEdit) => Promise<void>;
  removeProperty: (id: string) => Promise<void>;
  removeRoom: (id: string) => Promise<void>;
  removeTenant: (id: string) => Promise<void>;
  deactivateTenant: (id: string) => Promise<void>;
  user: User | null;
  authReady: boolean;
  isLoadingData: boolean;
  isAuthenticated: boolean;
  userProfile: UserProfile | null;
  properties: Property[];
  rooms: Room[];
  tenants: Tenant[];
  contracts: Contract[];
  invoices: Invoice[];
  cancelledInvoices: Invoice[];
  cancelInvoice: (id:string, reason:string)=>Promise<void>;
  payments: Payment[];
  expenses: Expense[];
  guardCash: GuardCashTx[];
  complaints: Complaint[];
  whatsappLogs: WhatsappLog[];
  toast: { message: string; type: 'success' | 'error' | 'info' } | null;
  dismissToast: () => void;
  showToast: (message: string, type?: 'success' | 'error' | 'info') => void;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  seedDemoToFirestore: () => Promise<void>;
  addProperty: (input: Omit<Property, 'id' | 'ownerId'>) => Promise<void>;
  addRoom: (input: Omit<Room, 'id' | 'ownerId'>) => Promise<void>;
  updateRoomStatus: (roomId: string, status: RoomStatus) => Promise<void>;
  addTenant: (input: Omit<Tenant, 'id' | 'ownerId'>) => Promise<void>;
  addContract: (input: Omit<Contract, 'id' | 'ownerId'>) => Promise<void>;
  generateMonthlyInvoices: (period?: string, dueDate?: string) => Promise<number>;
  recordPayment: (
    invoice: Invoice,
    method: Payment['method'],
    paymentDate: string,
    guardName?: string,
    notes?: string
  ) => Promise<Payment>;
  addExpense: (input: Omit<Expense, 'id' | 'ownerId'>) => Promise<void>;
  addGuardCashTx: (input: Omit<GuardCashTx, 'id' | 'ownerId'>) => Promise<void>;
  addComplaint: (input: Omit<Complaint, 'id' | 'ownerId'>) => Promise<void>;
  updateComplaintStatus: (
    complaintId: string,
    status: ComplaintStatus,
    resolutionNotes?: string
  ) => Promise<void>;
  addWhatsappLog: (input: Omit<WhatsappLog, 'id' | 'ownerId'>) => Promise<void>;
  updateSubscriptionSettings: (
    plan: PlanId,
    billingCycle: BillingCycleOption,
    businessName?: string
  ) => Promise<void>;
}

const KosKuContext = createContext<KosKuContextValue | null>(null);

function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now().toString(36)}-${rand}`;
}

function clampStr(value: string, max: number): string {
  return value.trim().slice(0, max);
}

export function KosKuProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isLoadingData, setIsLoadingData] = useState(false);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);

  const [properties, setProperties] = useState<Property[]>(INITIAL_PROPERTIES);
  const [rooms, setRooms] = useState<Room[]>(INITIAL_ROOMS);
  const [tenants, setTenants] = useState<Tenant[]>(INITIAL_TENANTS);
  const [contracts, setContracts] = useState<Contract[]>(INITIAL_CONTRACTS);
  const [invoices, setInvoices] = useState<Invoice[]>(INITIAL_INVOICES);
  const [payments, setPayments] = useState<Payment[]>(INITIAL_PAYMENTS);
  const [expenses, setExpenses] = useState<Expense[]>(INITIAL_EXPENSES);
  const [guardCash, setGuardCash] = useState<GuardCashTx[]>(INITIAL_GUARD_CASH);
  const [complaints, setComplaints] = useState<Complaint[]>(INITIAL_COMPLAINTS);
  const [whatsappLogs, setWhatsappLogs] = useState<WhatsappLog[]>(INITIAL_WHATSAPP_LOGS);

  const [toast, setToast] = useState<{
    message: string;
    type: 'success' | 'error' | 'info';
  } | null>(null);

  const showToast = useCallback(
    (message: string, type: 'success' | 'error' | 'info' = 'success') => {
      setToast({ message, type });
    },
    []
  );

  const dismissToast = useCallback(() => setToast(null), []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(timer);
  }, [toast]);

  const loadDemoData = useCallback(() => {
    setUserProfile(null);
    setProperties(INITIAL_PROPERTIES);
    setRooms(INITIAL_ROOMS);
    setTenants(INITIAL_TENANTS);
    setContracts(INITIAL_CONTRACTS);
    setInvoices(INITIAL_INVOICES);
    setPayments(INITIAL_PAYMENTS);
    setExpenses(INITIAL_EXPENSES);
    setGuardCash(INITIAL_GUARD_CASH);
    setComplaints(INITIAL_COMPLAINTS);
    setWhatsappLogs(INITIAL_WHATSAPP_LOGS);
  }, []);

  const loadUserFirestoreData = useCallback(async (firebaseUser: User) => {
    setIsLoadingData(true);
    const uid = firebaseUser.uid;
    try {
      const userRef = doc(db, 'users', uid);
      let userSnap;
      try {
        userSnap = await getDoc(userRef);
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, `users/${uid}`);
      }

      if (userSnap.exists()) {
        const data = userSnap.data() as UserProfile;
        setUserProfile(data);
      } else {
        const newProfile: UserProfile = {
          uid,
          displayName: clampStr(firebaseUser.displayName || 'Pemilik Kos', FIELD_LIMITS.DISPLAY_NAME_MAX),
          email: firebaseUser.email || 'pemilik@kosku.id',
          plan: 'pro',
          billingCycle: 'bulanan',
          businessName: 'KosKu Manajemen',
          whatsappSenderName: clampStr(firebaseUser.displayName || 'Admin KosKu', FIELD_LIMITS.DISPLAY_NAME_MAX),
        };
        try {
          await setDoc(userRef, {
            ...newProfile,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          setUserProfile(newProfile);
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `users/${uid}`);
        }
      }

      const fetchOwned = async <T extends { id: string }>(colName: string): Promise<T[]> => {
        try {
          const q = query(collection(db, colName), where('ownerId', '==', uid));
          const snap = await getDocs(q);
          return snap.docs.map((d) => ({ ...(d.data() as Omit<T, 'id'>), id: d.id } as T));
        } catch (err) {
          handleFirestoreError(err, OperationType.LIST, colName);
        }
      };

      const [
        propsRes,
        roomsRes,
        tenantsRes,
        contractsRes,
        invoicesRes,
        paymentsRes,
        expensesRes,
        guardCashRes,
        complaintsRes,
        waLogsRes,
      ] = await Promise.all([
        fetchOwned<Property>('properties'),
        fetchOwned<Room>('rooms'),
        fetchOwned<Tenant>('tenants'),
        fetchOwned<Contract>('contracts'),
        fetchOwned<Invoice>('invoices'),
        fetchOwned<Payment>('payments'),
        fetchOwned<Expense>('expenses'),
        fetchOwned<GuardCashTx>('guardCash'),
        fetchOwned<Complaint>('complaints'),
        fetchOwned<WhatsappLog>('whatsappLogs'),
      ]);

      setProperties(propsRes);
      setRooms(roomsRes);
      setTenants(tenantsRes);
      setContracts(contractsRes);
      setInvoices(invoicesRes);
      setPayments(paymentsRes);
      setExpenses(expensesRes);
      setGuardCash(guardCashRes);
      setComplaints(complaintsRes);
      setWhatsappLogs(waLogsRes);
    } finally {
      setIsLoadingData(false);
    }
  }, []);

  useEffect(() => {
    testConnection();
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (firebaseUser) {
        loadUserFirestoreData(firebaseUser).catch((err) => {
          console.error(err);
          showToast('Gagal memuat data akun dari Cloud Firestore.', 'error');
        });
      } else {
        loadDemoData();
      }
    });
    return unsubscribe;
  }, [loadDemoData, loadUserFirestoreData, showToast]);

  const signInWithGoogle = useCallback(async () => {
    try {
      await signInWithPopup(auth, googleProvider);
      showToast('Berhasil masuk dengan akun Google Anda.', 'success');
    } catch (err) {
      const rawCode = typeof err === 'object' && err !== null && 'code' in err ? String(err.code) : '';
      const rawMessage = err instanceof Error ? err.message : typeof err === 'string' ? err : '';
      const embeddedCode = rawMessage.match(/\bauth\/[a-z0-9-]+\b/i)?.[0];
      const code = /^auth\/[a-z0-9-]+$/i.test(rawCode) ? rawCode : embeddedCode || 'auth/unknown';
      const diagnostic = /API_KEY_INVALID|API key not valid|invalid.api.key/i.test(rawMessage) ? 'API key ditolak' :
        /API_KEY_SERVICE_BLOCKED|API_KEY_HTTP_REFERRER_BLOCKED|PERMISSION_DENIED/i.test(rawMessage) ? 'Pembatasan API atau izin' :
        /CONFIGURATION_NOT_FOUND|OPERATION_NOT_ALLOWED/i.test(rawMessage) ? 'Konfigurasi Authentication' :
        /popup|window\.open/i.test(rawMessage) ? 'Jendela autentikasi' :
        /network|fetch|offline/i.test(rawMessage) ? 'Koneksi jaringan' :
        /storage|cookie/i.test(rawMessage) ? 'Penyimpanan browser' :
        err instanceof TypeError ? 'TypeError' : err instanceof Error ? 'Error tanpa kode Firebase' : 'Exception nonstandar';
      const messages: Record<string, string> = {
        'auth/popup-blocked': 'Pop-up Google diblokir. Buka Staging di Chrome dan izinkan pop-up untuk situs ini.',
        'auth/popup-closed-by-user': 'Jendela login Google ditutup sebelum selesai.',
        'auth/cancelled-popup-request': 'Permintaan login sebelumnya dibatalkan. Coba sekali lagi.',
        'auth/unauthorized-domain': 'Domain ini belum diizinkan di Firebase Authentication Staging.',
        'auth/invalid-api-key': 'API key Firebase Staging tidak valid.',
        'auth/operation-not-allowed': 'Google Sign-In belum diaktifkan di Firebase Staging.',
        'auth/network-request-failed': 'Koneksi autentikasi gagal. Periksa jaringan dan browser.',
        'auth/web-storage-unsupported': 'Browser membatasi penyimpanan yang diperlukan untuk login.',
      };
      console.warn('Staging Google sign-in:', code, diagnostic);
      showToast((messages[code] || 'Login Google gagal: ' + diagnostic + '.') + ' (' + code + ')', 'error');
    }
  }, [showToast]);

  const signOut = useCallback(async () => {
    try {
      await firebaseSignOut(auth);
      loadDemoData();
      showToast('Anda telah keluar. Aplikasi kembali ke mode demo lokal.', 'info');
    } catch (err) {
      console.error(err);
      showToast('Gagal keluar dari sesi saat ini.', 'error');
    }
  }, [loadDemoData, showToast]);

  const seedDemoToFirestore = useCallback(async () => {
    if (!user || isLoadingData || process.env.NEXT_PUBLIC_APP_ENV !== 'staging') return;
    setIsLoadingData(true);
    try {
      const uid = user.uid;
      const owned = async (name: string) => (await getDocs(query(collection(db, name), where('ownerId', '==', uid)))).docs;
      const existingProps = await owned('properties');
      // Refuse to mix legacy or manually created data with the new recoverable seed.
      if (existingProps.some(d => !d.id.startsWith('sample-v2-'))) {
        showToast('Data lama dipertahankan. Pemulihan otomatis hanya tersedia untuk data contoh versi baru.', 'info');
        return;
      }
      const existingIds = new Set<string>();
      for (const name of ['properties', 'rooms', 'tenants', 'contracts', 'invoices']) {
        for (const d of await owned(name)) existingIds.add(`${name}/${d.id}`);
      }
      const pending: { name: string; id: string; data: Record<string, unknown> }[] = [];
      const addMissing = (name: string, id: string, data: Record<string, unknown>) => {
        if (!existingIds.has(`${name}/${id}`)) pending.push({ name, id, data });
      };
      const idMap: Record<string, string> = {};

      // Seed <= 3 properties, <= 6 rooms, <= 4 tenants, <= 4 contracts, <= 4 invoices
      const sampleProps = INITIAL_PROPERTIES.slice(0, 3);
      for (const p of sampleProps) {
        const newId = await sampleDocumentId(uid, 'prop', p.id);
        idMap[p.id] = newId;
        addMissing('properties', newId, {
          ownerId: uid,
          name: clampStr(p.name, FIELD_LIMITS.NAME_MAX),
          address: clampStr(p.address, FIELD_LIMITS.ADDRESS_MAX),
          city: clampStr(p.city, FIELD_LIMITS.CITY_MAX),
          totalRooms: p.totalRooms,
          guardName: clampStr(p.guardName, 80),
          guardPhone: clampStr(p.guardPhone, FIELD_LIMITS.PHONE_MAX),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      const sampleRooms = INITIAL_ROOMS.filter((r) => idMap[r.propertyId]).slice(0, 6);
      for (const r of sampleRooms) {
        const newId = await sampleDocumentId(uid, 'room', r.id);
        idMap[r.id] = newId;
        addMissing('rooms', newId, {
          ownerId: uid,
          propertyId: idMap[r.propertyId],
          roomNumber: clampStr(r.roomNumber, FIELD_LIMITS.ROOM_NUMBER_MAX),
          floor: r.floor,
          type: r.type,
          monthlyPrice: r.monthlyPrice,
          facilities: clampStr(r.facilities, FIELD_LIMITS.FACILITIES_MAX),
          status: r.status,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      const sampleTenants = INITIAL_TENANTS.filter((t) => idMap[t.roomId]).slice(0, 4);
      for (const t of sampleTenants) {
        const newId = await sampleDocumentId(uid, 'ten', t.id);
        idMap[t.id] = newId;
        addMissing('tenants', newId, {
          ownerId: uid,
          propertyId: idMap[t.propertyId],
          roomId: idMap[t.roomId],
          fullName: clampStr(t.fullName, FIELD_LIMITS.NAME_MAX),
          phone: clampStr(t.phone, FIELD_LIMITS.PHONE_MAX),
          nikLast4: t.nikLast4,
          occupation: clampStr(t.occupation, 80),
          emergencyContact: clampStr(t.emergencyContact, 120),
          moveInDate: t.moveInDate,
          status: t.status,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      const sampleContracts = INITIAL_CONTRACTS.filter((c) => idMap[c.tenantId]).slice(0, 4);
      for (const c of sampleContracts) {
        const newId = await sampleDocumentId(uid, 'ctr', c.id);
        idMap[c.id] = newId;
        addMissing('contracts', newId, {
          ownerId: uid,
          propertyId: idMap[c.propertyId],
          roomId: idMap[c.roomId],
          tenantId: idMap[c.tenantId],
          startDate: c.startDate,
          endDate: c.endDate,
          billingCycle: c.billingCycle,
          monthlyRent: c.monthlyRent,
          depositAmount: c.depositAmount,
          status: c.status,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      const sampleInvoices = INITIAL_INVOICES.filter((i) => idMap[i.contractId]).slice(0, 4);
      for (const inv of sampleInvoices) {
        const newId = await sampleDocumentId(uid, 'inv', inv.id);
        idMap[inv.id] = newId;
        addMissing('invoices', newId, {
          ownerId: uid,
          propertyId: idMap[inv.propertyId],
          roomId: idMap[inv.roomId],
          tenantId: idMap[inv.tenantId],
          contractId: idMap[inv.contractId],
          invoiceNumber: inv.invoiceNumber,
          period: inv.period,
          dueDate: inv.dueDate,
          roomAmount: inv.roomAmount,
          extraAmount: inv.extraAmount,
          totalAmount: inv.totalAmount,
          status: inv.status === 'lunas' ? 'belum_bayar' : inv.status,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      // Write parents first. Rules reject overwriting existing createdAt.
      for (const item of pending) {
        try {
          await setDoc(doc(db, item.name, item.id), item.data);
        } catch (err) {
          const latest = await owned(item.name);
          if (!latest.some(d => d.id === item.id)) throw err;
        }
      }
      await loadUserFirestoreData(user);
      showToast('Data contoh berhasil disimpan ke akun Cloud Firestore Anda.', 'success');
    } catch (err) {
      console.error('Gagal memuat data contoh:', err);
      await loadUserFirestoreData(user);
      showToast('Pemuatan data contoh terhenti. Coba lagi untuk melanjutkan tanpa menimpa data lama.', 'error');
    } finally {
      setIsLoadingData(false);
    }
  }, [loadUserFirestoreData, showToast, user, isLoadingData, properties.length]);

  const addProperty = useCallback(
    async (input: Omit<Property, 'id' | 'ownerId'>) => {
      const id = makeId('prop');
      const ownerId = user?.uid || DEMO_OWNER_ID;
      const newItem: Property = {
        ...input,
        id,
        ownerId,
        name: clampStr(input.name, FIELD_LIMITS.NAME_MAX),
        address: clampStr(input.address, FIELD_LIMITS.ADDRESS_MAX),
        city: clampStr(input.city, FIELD_LIMITS.CITY_MAX),
        guardName: clampStr(input.guardName, 80),
        guardPhone: clampStr(input.guardPhone, FIELD_LIMITS.PHONE_MAX),
      };

      if (user) {
        try {
          await setDoc(doc(db, 'properties', id), {
            ownerId: newItem.ownerId,
            name: newItem.name,
            address: newItem.address,
            city: newItem.city,
            totalRooms: newItem.totalRooms,
            guardName: newItem.guardName,
            guardPhone: newItem.guardPhone,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `properties/${id}`);
        }
      }

      setProperties((prev) => [newItem, ...prev]);
      showToast(`Properti "${newItem.name}" berhasil ditambahkan.`);
    },
    [showToast, user]
  );

  const addRoom = useCallback(
    async (input: Omit<Room, 'id' | 'ownerId'>) => {
      const id = makeId('room');
      const ownerId = user?.uid || DEMO_OWNER_ID;
      const newItem: Room = {
        ...input,
        id,
        ownerId,
        roomNumber: clampStr(input.roomNumber, FIELD_LIMITS.ROOM_NUMBER_MAX),
        facilities: clampStr(input.facilities, FIELD_LIMITS.FACILITIES_MAX),
      };

      if (user) {
        try {
          await setDoc(doc(db, 'rooms', id), {
            ...withoutId(newItem),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `rooms/${id}`);
        }
      }

      setRooms((prev) => [newItem, ...prev]);
      showToast(`Kamar ${newItem.roomNumber} berhasil ditambahkan.`);
    },
    [showToast, user]
  );

  const updateRoomStatus = useCallback(
    async (roomId: string, status: RoomStatus) => {
      const target = rooms.find((r) => r.id === roomId);
      if (!target) return;
      if (tenants.some(t=>t.roomId===roomId && t.status==='aktif') && status!=='terisi') {showToast('Kamar masih memiliki penghuni aktif.','error');return;}

      if (user) {
        try {
          await updateDoc(doc(db, 'rooms', roomId), {
            status,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `rooms/${roomId}`);
        }
      }

      setRooms((prev) => prev.map((r) => (r.id === roomId ? { ...r, status } : r)));
      showToast(`Status kamar ${target.roomNumber} diperbarui.`);
    },
    [rooms, tenants, showToast, user]
  );

  const addTenant = useCallback(
    async (input: Omit<Tenant, 'id' | 'ownerId'>) => {
      const id = makeId('ten');
      const ownerId = user?.uid || DEMO_OWNER_ID;
      const newItem: Tenant = {
        ...input,
        id,
        ownerId,
        fullName: clampStr(input.fullName, FIELD_LIMITS.NAME_MAX),
        phone: clampStr(input.phone, FIELD_LIMITS.PHONE_MAX),
        occupation: clampStr(input.occupation, 80),
        emergencyContact: clampStr(input.emergencyContact, 120),
      };

      if (user) {
        try {
          await runTransaction(db, async tx => {
            const roomRef = doc(db, 'rooms', newItem.roomId);
            const snapshot = await tx.get(roomRef);
            if (!snapshot.exists() || snapshot.data().ownerId !== ownerId || snapshot.data().propertyId !== newItem.propertyId || snapshot.data().status !== 'kosong') throw new Error('Kamar tidak tersedia.');
            tx.set(doc(db, 'tenants', id), { ...withoutId(newItem), createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
            tx.update(roomRef, { status: 'terisi', updatedAt: serverTimestamp() });
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `tenants/${id}`);
        }
      }

      setTenants((prev) => [newItem, ...prev]);
      setRooms((prev) =>
        prev.map((r) => (r.id === newItem.roomId ? { ...r, status: 'terisi' } : r))
      );
      showToast(`Penghuni ${newItem.fullName} berhasil didaftarkan.`);
    },
    [showToast, user]
  );

  const addContract = useCallback(
    async (input: Omit<Contract, 'id' | 'ownerId'>) => {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(input.startDate) || !/^\d{4}-\d{2}-\d{2}$/.test(input.endDate) || input.endDate <= input.startDate || input.endDate < todayWita()) throw new Error('Periode kontrak tidak valid.');
      const id = makeId('ctr');
      const ownerId = user?.uid || DEMO_OWNER_ID;
      const newItem: Contract = { ...input, id, ownerId, status:'aktif' };
      if (user) {
        await runTransaction(db, async tx => {
          const tenantRef = doc(db,'tenants',input.tenantId);
          const roomRef = doc(db,'rooms',input.roomId);
          const tenant = await tx.get(tenantRef);
          const room = await tx.get(roomRef);
          if (!tenant.exists() || !room.exists() || tenant.data().ownerId !== ownerId || room.data().ownerId !== ownerId || tenant.data().status !== 'aktif' || tenant.data().roomId !== input.roomId || tenant.data().propertyId !== input.propertyId || room.data().propertyId !== input.propertyId || room.data().status !== 'terisi') throw new Error('Penghuni aktif dan kamar yang sesuai diperlukan.');
          validateContractDates(input.startDate,input.endDate,tenant.data().moveInDate,input.billingCycle);
          const existing = await getDocsFromServer(query(collection(db,'contracts'),where('ownerId','==',ownerId)));
          if (hasActiveContract(existing.docs.map(d=>d.data() as Contract),input.tenantId,input.roomId)) throw new Error('Penghuni atau kamar sudah memiliki kontrak aktif.');
          // Both existing documents act as transaction locks; competing writers retry and requery.
          tx.update(tenantRef,{updatedAt:serverTimestamp()});
          tx.update(roomRef,{updatedAt:serverTimestamp()});
          tx.set(doc(db,'contracts',id),{...withoutId(newItem),monthlyRent:room.data().monthlyPrice,createdAt:serverTimestamp(),updatedAt:serverTimestamp()});
        });
        await loadUserFirestoreData(user);
      } else {
        const tenant=tenants.find(t=>t.id===input.tenantId && t.status==='aktif' && t.roomId===input.roomId && t.propertyId===input.propertyId);
        const room=rooms.find(r=>r.id===input.roomId && r.propertyId===input.propertyId && r.status==='terisi');
        if(!tenant || !room || hasActiveContract(contracts,input.tenantId,input.roomId)) throw new Error('Penghuni atau kamar tidak tersedia untuk kontrak baru.');
        validateContractDates(input.startDate,input.endDate,tenant.moveInDate,input.billingCycle);
        setContracts(prev=>[{...newItem,monthlyRent:room.monthlyPrice},...prev]);
      }
      showToast('Kontrak sewa baru berhasil dibuat.');
    },
    [showToast,user,tenants,rooms,contracts,loadUserFirestoreData]
  );

  // Existing invoices are immutable here. With financial history only extend the end date.
  const updateContract = async (id:string,input:ContractEdit) => {
    const original=contracts.find(c=>c.id===id);
    if(!original || original.status==='berakhir') throw new Error('Kontrak yang sudah diakhiri tidak dapat diedit.');
    const validate=(old:Contract,moveInDate:string,hasInvoices:boolean)=>{
      validateContractDates(input.startDate,input.endDate,moveInDate,input.billingCycle);
      if(!Number.isFinite(input.monthlyRent)||input.monthlyRent<=0||input.monthlyRent>100000000||!Number.isFinite(input.depositAmount)||input.depositAmount<0||input.depositAmount>200000000) throw new Error('Nominal kontrak tidak valid.');
      if(hasInvoices&&(input.startDate!==old.startDate||input.billingCycle!==old.billingCycle||input.monthlyRent!==old.monthlyRent||input.depositAmount!==old.depositAmount||input.endDate<old.endDate)) throw new Error('Kontrak memiliki riwayat tagihan. Hanya perpanjangan tanggal akhir yang diizinkan.');
      if(input.startDate!==old.startDate) throw new Error('Koreksi tanggal mulai memerlukan pembatalan kontrak tanpa tagihan dan pembuatan ulang. Aturan database saat ini melarang perubahan tanggal mulai.');
    };
    if(user){
      await runTransaction(db,async tx=>{
        const ref=doc(db,'contracts',id),snap=await tx.get(ref);
        if(!snap.exists()||snap.data().ownerId!==user.uid||snap.data().status==='berakhir') throw new Error('Kontrak tidak tersedia.');
        const old={...snap.data(),id} as Contract;
        const tenant=await tx.get(doc(db,'tenants',old.tenantId));
        if(!tenant.exists()||tenant.data().status!=='aktif') throw new Error('Penghuni tidak aktif.');
        const history=await getDocsFromServer(query(collection(db,'invoices'),where('ownerId','==',user.uid),where('contractId','==',id)));
        validate(old,tenant.data().moveInDate,!history.empty);
        tx.update(ref,{...input,status:'aktif',updatedAt:serverTimestamp()});
      });
      await loadUserFirestoreData(user);
    }else{
      const tenant=tenants.find(t=>t.id===original.tenantId);
      if(!tenant) throw new Error('Penghuni tidak ditemukan.');
      validate(original,tenant.moveInDate,invoices.some(i=>i.contractId===id));
      setContracts(prev=>prev.map(c=>c.id===id?{...c,...input,status:'aktif'}:c));
    }
    showToast('Kontrak diperbarui.');
  };
  const endContract = async(id:string)=>{
    if(user) await runTransaction(db,async tx=>{
      const ref=doc(db,'contracts',id),s=await tx.get(ref);
      if(!s.exists()||s.data().ownerId!==user.uid||s.data().status==='berakhir') throw new Error('Kontrak tidak aktif.');
      tx.update(ref,{status:'berakhir',updatedAt:serverTimestamp()});
    });
    setContracts(prev=>prev.map(c=>c.id===id?{...c,status:'berakhir'}:c));
    showToast('Kontrak diakhiri. Penghuni dan riwayat tagihan tetap tersimpan.');
  };
  const removeContract = async(id:string)=>{
    if(user){
      await runTransaction(db,async tx=>{
        const ref=doc(db,'contracts',id),s=await tx.get(ref);
        if(!s.exists()||s.data().ownerId!==user.uid) throw new Error('Kontrak tidak ditemukan.');
        const history=await getDocsFromServer(query(collection(db,'invoices'),where('ownerId','==',user.uid),where('contractId','==',id)));
        if(!history.empty) throw new Error('Kontrak memiliki riwayat tagihan dan tidak dapat dihapus.');
        tx.delete(ref);
      });
    }else if(invoices.some(i=>i.contractId===id)) throw new Error('Kontrak memiliki riwayat tagihan.');
    setContracts(prev=>prev.filter(c=>c.id!==id));showToast('Kontrak tanpa tagihan dihapus.');
  };

  const deactivateTenant = async (id: string) => {
    const target=tenants.find(t=>t.id===id);
    if(!target || target.status!=='aktif') throw new Error('Penghuni aktif tidak ditemukan.');
    if(user){
      await runTransaction(db,async tx=>{
        const tenantRef=doc(db,'tenants',id);
        const tenant=await tx.get(tenantRef);
        if(!tenant.exists() || tenant.data().ownerId!==user.uid || tenant.data().status!=='aktif') throw new Error('Penghuni sudah keluar atau tidak ditemukan.');
        const roomId=tenant.data().roomId as string;
        const roomRef=doc(db,'rooms',roomId);
        const room=await tx.get(roomRef);
        if(!room.exists() || room.data().ownerId!==user.uid || room.data().propertyId!==tenant.data().propertyId) throw new Error('Data kamar tidak sesuai.');
        const [others,related]=await Promise.all([
          getDocsFromServer(query(collection(db,'tenants'),where('ownerId','==',user.uid))),
          getDocsFromServer(query(collection(db,'contracts'),where('ownerId','==',user.uid)))
        ]);
        const active=related.docs.filter(d=>d.data().tenantId===id && d.data().status!=='berakhir');
        if(active.length>450) throw new Error('Terlalu banyak kontrak terkait untuk satu transaksi.');
        const fresh=await Promise.all(active.map(d=>tx.get(d.ref)));
        const occupied=others.docs.some(d=>d.id!==id && d.data().roomId===roomId && d.data().status==='aktif');
        tx.update(tenantRef,{status:'keluar',updatedAt:serverTimestamp()});
        for(const d of fresh) if(d.exists() && d.data().status!=='berakhir') tx.update(d.ref,{status:'berakhir',updatedAt:serverTimestamp()});
        tx.update(roomRef,{status:room.data().status==='perbaikan'?'perbaikan':occupied?'terisi':'kosong',updatedAt:serverTimestamp()});
      });
      await loadUserFirestoreData(user);
    }else{
      const occupied=tenants.some(t=>t.id!==id && t.roomId===target.roomId && t.status==='aktif');
      setTenants(prev=>prev.map(t=>t.id===id?{...t,status:'keluar'}:t));
      setContracts(prev=>prev.map(c=>c.tenantId===id?{...c,status:'berakhir'}:c));
      setRooms(prev=>prev.map(r=>r.id===target.roomId && r.status!=='perbaikan'?{...r,status:occupied?'terisi':'kosong'}:r));
    }
    showToast('Penghuni dinonaktifkan. Riwayat tagihan dan pembayaran tetap tersimpan.');
  };

  const updateProperty = async (id: string, input: PropertyEdit) => {
    if (input.totalRooms < rooms.filter(r => r.propertyId === id).length) throw new Error('Kapasitas tidak boleh lebih kecil dari jumlah kamar terdaftar.');
    if (user) await updateDoc(doc(db,'properties',id), {...input, updatedAt:serverTimestamp()});
    setProperties(prev => prev.map(p => p.id === id ? {...p,...input} : p));
    showToast('Properti berhasil diperbarui.');
  };
  const updateRoom = async (id: string, input: RoomEdit) => {
    const room = rooms.find(r => r.id === id);
    if (!room) throw new Error('Kamar tidak ditemukan.');
    if (rooms.some(r => r.id !== id && r.propertyId === room.propertyId && r.roomNumber.trim().toLowerCase() === input.roomNumber.trim().toLowerCase())) throw new Error('Nomor kamar sudah digunakan.');
    if (user) await updateDoc(doc(db,'rooms',id), {...input, updatedAt:serverTimestamp()});
    setRooms(prev => prev.map(r => r.id === id ? {...r,...input} : r));
    showToast('Kamar berhasil diperbarui.');
  };
  const updateTenant = async (id: string, input: TenantEdit) => {
    if (!/^\d{4}$/.test(input.nikLast4)) throw new Error('NIK harus 4 digit.');
    if (user) await updateDoc(doc(db,'tenants',id), {...input, updatedAt:serverTimestamp()});
    setTenants(prev => prev.map(t => t.id === id ? {...t,...input} : t));
    showToast('Penghuni berhasil diperbarui.');
  };
  // Query fresh owned records rather than relying on stale UI state.
  const hasReference = async (name: string, field: string, id: string, local: readonly object[]) => {
    if (!user) return local.some(item => (item as Record<string, unknown>)[field] === id);
    const result = await getDocs(query(collection(db,name),where('ownerId','==',user.uid),where(field,'==',id)));
    return !result.empty;
  };
  const removeProperty = async (id: string) => {
    const refs = [['rooms',rooms],['tenants',tenants],['contracts',contracts],['invoices',invoices],['payments',payments],['expenses',expenses],['guardCash',guardCash],['complaints',complaints],['whatsappLogs',whatsappLogs]] as const;
    for (const [name,items] of refs) if (await hasReference(name,'propertyId',id,items)) throw new Error('Properti masih memiliki data terkait. Penghapusan dibatalkan.');
    if (user) await deleteDoc(doc(db,'properties',id));
    setProperties(prev=>prev.filter(p=>p.id!==id)); showToast('Properti dihapus.');
  };
  const removeRoom = async (id: string) => {
    const refs = [['tenants',tenants],['contracts',contracts],['invoices',invoices],['complaints',complaints]] as const;
    for (const [name,items] of refs) if (await hasReference(name,'roomId',id,items)) throw new Error('Kamar masih memiliki data terkait.');
    if (user) await deleteDoc(doc(db,'rooms',id));
    setRooms(prev=>prev.filter(r=>r.id!==id)); showToast('Kamar dihapus.');
  };
  const removeTenant = async (id: string) => {
    const refs = [['contracts',contracts],['invoices',invoices],['payments',payments],['complaints',complaints],['whatsappLogs',whatsappLogs]] as const;
    for (const [name,items] of refs) if (await hasReference(name,'tenantId',id,items)) throw new Error('Penghuni memiliki riwayat terkait; tidak dapat dihapus.');
    const tenant=tenants.find(t=>t.id===id);
    if (!tenant) throw new Error('Penghuni tidak ditemukan.');
    if (tenant.status === 'aktif') throw new Error('Penghuni aktif tidak dapat dihapus. Pertahankan riwayat hunian.');
    if (user) await deleteDoc(doc(db,'tenants',id));
    setTenants(prev=>prev.filter(t=>t.id!==id)); showToast('Penghuni dihapus.');
  };
  const generateMonthlyInvoices = useCallback(
    async ():Promise<number>=>{
      const ownerId=user?.uid||DEMO_OWNER_ID;
      const today=todayWita();
      let created=0,review=0;
      const demoCreated:Invoice[]=[];
      const buildInvoice=async(c:Contract,cycle:ReturnType<typeof dueCycles>[number],history:Invoice[]):Promise<Invoice>=>{
        const suffix=await invoiceIdentity(ownerId,c.id,invoiceRevisionKey(cycle.dueDate,history));
        return {id:'inv-'+suffix,ownerId,propertyId:c.propertyId,roomId:c.roomId,tenantId:c.tenantId,contractId:c.id,invoiceNumber:'INV/'+cycle.dueDate.slice(0,4)+'/'+suffix,period:cycle.period,dueDate:cycle.dueDate,roomAmount:cycle.amount,extraAmount:0,totalAmount:cycle.amount,status:'belum_bayar'};
      };
      try{
        const current=user?(await getDocsFromServer(query(collection(db,'contracts'),where('ownerId','==',ownerId)))).docs.map(d=>({...d.data(),id:d.id} as Contract)):contracts;
        for(const candidate of current){
          if(candidate.status==='berakhir'||candidate.endDate<=today)continue;
          if(user){
            const result=await runTransaction(db,async tx=>{
              const ref=doc(db,'contracts',candidate.id),snap=await tx.get(ref);
              if(!snap.exists()||snap.data().ownerId!==ownerId||snap.data().status==='berakhir')return {count:0,review:false};
              const contract={...snap.data(),id:snap.id} as Contract;
              const tenant=await tx.get(doc(db,'tenants',contract.tenantId));
              if(!tenant.exists()||tenant.data().ownerId!==ownerId||tenant.data().status!=='aktif'||tenant.data().roomId!==contract.roomId||tenant.data().propertyId!==contract.propertyId)return {count:0,review:true};
              const history=await getDocsFromServer(query(collection(db,'invoices'),where('ownerId','==',ownerId),where('contractId','==',contract.id)));
              const allRows=history.docs.map(d=>({...d.data(),id:d.id} as Invoice));
              const rows=activeBillingRows(allRows);
              if(hasLegacyBilling(rows))return {count:0,review:true};
              try{validateContractDates(contract.startDate,contract.endDate,tenant.data().moveInDate,contract.billingCycle);}catch{return {count:0,review:true};}
              const cycles=dueCycles(contract,tenant.data().moveInDate,today).filter(c=>!overlapsBilledCycle(c,rows));
              if(!cycles.length)return {count:0,review:false};
              // Shared contract lock serializes generation, editing, checkout and deletion.
              tx.update(ref,{updatedAt:serverTimestamp()});
              for(const cycle of cycles){
                const inv=await buildInvoice(contract,cycle,allRows);
                tx.set(doc(db,'invoices',inv.id),{...withoutId(inv),createdAt:serverTimestamp(),updatedAt:serverTimestamp()});
              }
              return {count:cycles.length,review:false};
            });
            created+=result.count;if(result.review)review++;
          }else{
            const tenant=tenants.find(t=>t.id===candidate.tenantId&&t.status==='aktif'&&t.roomId===candidate.roomId&&t.propertyId===candidate.propertyId);
            const allRows=[...invoices,...demoCreated].filter(i=>i.contractId===candidate.id);
            const rows=activeBillingRows(allRows);
            if(!tenant||hasLegacyBilling(rows)){review++;continue;}
            try{validateContractDates(candidate.startDate,candidate.endDate,tenant.moveInDate,candidate.billingCycle);}catch{review++;continue;}
            for(const cycle of dueCycles(candidate,tenant.moveInDate,today)){
              if(overlapsBilledCycle(cycle,rows))continue;
              demoCreated.push(await buildInvoice(candidate,cycle,allRows));created++;
            }
          }
        }
        if(user)await loadUserFirestoreData(user);
        else setInvoices(prev=>[...demoCreated.filter(i=>!prev.some(p=>p.id===i.id)),...prev]);
        showToast(`${created} tagihan diterbitkan.${review?' '+review+' kontrak perlu ditinjau (data lama atau tidak sesuai).':''}`,review?'info':created?'success':'info');
      }catch(err){
        console.error('Gagal menerbitkan tagihan:',err);
        if(user){try{await loadUserFirestoreData(user);}catch{}}
        showToast('Penerbitan terhenti. Muat ulang sebelum mencoba lagi. Tagihan yang sudah terbit tetap tersimpan.','error');
      }
      return created;
    },[contracts,tenants,invoices,showToast,user,loadUserFirestoreData]
  );

  const cancelInvoice=async(id:string,reason:string)=>{
    const clean=reason.trim();
    if(clean.length<5||clean.length>200)throw new Error('Alasan pembatalan harus 5-200 karakter.');
    if(process.env.NEXT_PUBLIC_APP_ENV!=='staging')throw new Error('Pembatalan hanya tersedia di staging.');
    if(user){
      await runTransaction(db,async tx=>{
        const ref=doc(db,'invoices',id),snap=await tx.get(ref);
        if(!snap.exists()||snap.data().ownerId!==user.uid)throw new Error('Tagihan tidak ditemukan.');
        const history=await getDocsFromServer(query(collection(db,'payments'),where('ownerId','==',user.uid),where('invoiceId','==',id)));
        if(!canCancelInvoice(snap.data().status,!history.empty))throw new Error('Tagihan lunas, dibatalkan atau memiliki pembayaran tidak dapat dibatalkan.');
        tx.update(ref,{status:'dibatalkan',cancelReason:clean,cancelledBy:user.uid,cancelledAt:serverTimestamp(),updatedAt:serverTimestamp()});
      });
      await loadUserFirestoreData(user);
    }else{
      const invoice=invoices.find(i=>i.id===id);
      if(!invoice||!canCancelInvoice(invoice.status,payments.some(p=>p.invoiceId===id)))throw new Error('Tagihan tidak dapat dibatalkan.');
      setInvoices(prev=>prev.map(i=>i.id===id?{...i,status:'dibatalkan',cancelReason:clean,cancelledBy:DEMO_OWNER_ID,cancelledAt:{seconds:Math.floor(Date.now()/1000),nanoseconds:0}}:i));
    }
    showToast('Tagihan dibatalkan; riwayat asli tetap tersimpan.');
  };

  const recordPayment = useCallback(
    async (
      invoice: Invoice,
      method: Payment['method'],
      paymentDate: string,
      guardName?: string,
      notes?: string
    ): Promise<Payment> => {
      const id = invoice.id;
      const ownerId = user?.uid || DEMO_OWNER_ID;
      // Stable per-invoice receipt identifier, independent of local payment counts.
      const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(invoice.id));
      const receiptSuffix = Array.from(new Uint8Array(digest).slice(0, 12), b => b.toString(16).padStart(2, '0')).join('');
      const payment: Payment = {
        id,
        ownerId,
        propertyId: invoice.propertyId,
        invoiceId: invoice.id,
        tenantId: invoice.tenantId,
        paymentDate,
        amount: invoice.totalAmount,
        method,
        guardName: guardName ? clampStr(guardName, 80) : undefined,
        notes: notes ? clampStr(notes, FIELD_LIMITS.NOTES_MAX) : 'Pelunasan tagihan sewa',
        receiptNumber: `KWT/${paymentDate.slice(0, 4)}/${receiptSuffix}`,
      };

      const cashTx: GuardCashTx | null = method === 'Tunai Penjaga' && guardName ? {
        id: makeId('gct'), ownerId, propertyId: invoice.propertyId,
        guardName: clampStr(guardName, 80), type: 'terima_tunai',
        amount: invoice.totalAmount, txDate: paymentDate,
        notes: `Penerimaan tunai tagihan ${invoice.invoiceNumber}`,
      } : null;
      try {
        if (!canCancelInvoice(invoice.status,payments.some(p => p.invoiceId === invoice.id))) {
          throw new Error('Tagihan sudah dibayar.');
        }
        if (method === 'Tunai Penjaga' && !cashTx) throw new Error('Nama penjaga wajib diisi.');
        if (user) {
          await runTransaction(db, async tx => {
            const invoiceRef = doc(db, 'invoices', invoice.id);
            const snapshot = await tx.get(invoiceRef);
            const current = snapshot.data();
            if (!current) throw new Error('Tagihan tidak ditemukan di Firestore. Muat ulang halaman.');
            if (current.ownerId !== user.uid) throw new Error('Tagihan bukan milik akun aktif.');
            if (!canCancelInvoice(current.status,false)) throw new Error('Tagihan telah lunas atau dibatalkan. Muat ulang halaman.');
            if (current.totalAmount !== payment.amount) throw new Error('Nominal tagihan berbeda dari Firestore. Muat ulang halaman.');
            if (current.propertyId !== payment.propertyId) throw new Error('Referensi properti tagihan berbeda. Muat ulang halaman.');
            if (current.tenantId !== payment.tenantId) throw new Error('Referensi penghuni tagihan berbeda. Muat ulang halaman.');
            tx.set(doc(db, 'payments', id), {
              ownerId, propertyId: payment.propertyId, invoiceId: payment.invoiceId,
              tenantId: payment.tenantId, paymentDate, amount: payment.amount, method,
              ...(payment.guardName ? { guardName: payment.guardName } : {}),
              ...(payment.notes ? { notes: payment.notes } : {}),
              receiptNumber: payment.receiptNumber, createdAt: serverTimestamp(),
            });
            tx.update(invoiceRef, { status: 'lunas', updatedAt: serverTimestamp() });
            if (cashTx) {
              const { id: cashId, ...cashData } = cashTx;
              tx.set(doc(db, 'guardCash', cashId), { ...cashData, createdAt: serverTimestamp() });
            }
          });
        }
      } catch (err) {
        if (user && auth.currentUser?.uid === user.uid) {
          try { await loadUserFirestoreData(user); } catch { /* Preserve original transaction error. */ }
        }
        showToast(err instanceof Error ? err.message : 'Pembayaran gagal disimpan.', 'error');
        throw err;
      }
      setPayments(prev => [payment, ...prev.filter(p => p.invoiceId !== payment.invoiceId)]);
      setInvoices(prev => prev.map(inv => inv.id === invoice.id ? { ...inv, status: 'lunas' } : inv));
      if (cashTx) setGuardCash(prev => [cashTx, ...prev]);

      showToast(`Pembayaran ${payment.receiptNumber} berhasil dicatat.`);
      return payment;
    },
    [payments, showToast, user, loadUserFirestoreData]
  );

  const addExpense = useCallback(
    async (input: Omit<Expense, 'id' | 'ownerId'>) => {
      const id = makeId('exp');
      const ownerId = user?.uid || DEMO_OWNER_ID;
      const newItem: Expense = {
        ...input,
        id,
        ownerId,
        description: clampStr(input.description, 180),
        recordedBy: clampStr(input.recordedBy, 80),
      };

      if (user) {
        try {
          await setDoc(doc(db, 'expenses', id), {
            ...newItem,
            createdAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `expenses/${id}`);
        }
      }

      setExpenses((prev) => [newItem, ...prev]);
      showToast('Pengeluaran operasional berhasil dicatat.');
    },
    [showToast, user]
  );

  const addGuardCashTx = useCallback(
    async (input: Omit<GuardCashTx, 'id' | 'ownerId'>) => {
      const id = makeId('gct');
      const ownerId = user?.uid || DEMO_OWNER_ID;
      const newItem: GuardCashTx = {
        ...input,
        id,
        ownerId,
        guardName: clampStr(input.guardName, 80),
        notes: clampStr(input.notes, 180),
      };

      if (user) {
        try {
          await setDoc(doc(db, 'guardCash', id), {
            ...newItem,
            createdAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `guardCash/${id}`);
        }
      }

      setGuardCash((prev) => [newItem, ...prev]);
      showToast('Mutasi kas penjaga berhasil dicatat.');
    },
    [showToast, user]
  );

  const addComplaint = useCallback(
    async (input: Omit<Complaint, 'id' | 'ownerId'>) => {
      const id = makeId('cmp');
      const ownerId = user?.uid || DEMO_OWNER_ID;
      const newItem: Complaint = {
        ...input,
        id,
        ownerId,
        title: clampStr(input.title, FIELD_LIMITS.COMPLAINT_TITLE_MAX),
        assignedGuard: clampStr(input.assignedGuard, 80),
        resolutionNotes: clampStr(input.resolutionNotes, FIELD_LIMITS.RESOLUTION_MAX),
      };

      if (user) {
        try {
          await setDoc(doc(db, 'complaints', id), {
            ownerId: newItem.ownerId,
            propertyId: newItem.propertyId,
            roomId: newItem.roomId,
            tenantId: newItem.tenantId,
            title: newItem.title,
            category: newItem.category,
            priority: newItem.priority,
            status: newItem.status,
            assignedGuard: newItem.assignedGuard,
            resolutionNotes: newItem.resolutionNotes,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `complaints/${id}`);
        }
      }

      setComplaints((prev) => [newItem, ...prev]);
      showToast('Tiket komplain penghuni berhasil dibuat.');
    },
    [showToast, user]
  );

  const updateComplaintStatus = useCallback(
    async (complaintId: string, status: ComplaintStatus, resolutionNotes?: string) => {
      if (user) {
        try {
          await updateDoc(doc(db, 'complaints', complaintId), {
            status,
            ...(resolutionNotes !== undefined
              ? { resolutionNotes: clampStr(resolutionNotes, FIELD_LIMITS.RESOLUTION_MAX) }
              : {}),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `complaints/${complaintId}`);
        }
      }

      setComplaints((prev) =>
        prev.map((c) =>
          c.id === complaintId
            ? {
                ...c,
                status,
                resolutionNotes:
                  resolutionNotes !== undefined ? resolutionNotes : c.resolutionNotes,
              }
            : c
        )
      );
      showToast('Status komplain berhasil diperbarui.');
    },
    [showToast, user]
  );

  const addWhatsappLog = useCallback(
    async (input: Omit<WhatsappLog, 'id' | 'ownerId'>) => {
      if (process.env.NEXT_PUBLIC_APP_ENV !== 'production') {
        showToast('WhatsApp dinonaktifkan di staging.', 'info');
        return;
      }
      const id = makeId('wa');
      const ownerId = user?.uid || DEMO_OWNER_ID;
      const newItem: WhatsappLog = {
        ...input,
        id,
        ownerId,
        phone: clampStr(input.phone, FIELD_LIMITS.PHONE_MAX),
        messagePreview: clampStr(input.messagePreview, FIELD_LIMITS.MESSAGE_PREVIEW_MAX),
      };

      if (user) {
        try {
          await setDoc(doc(db, 'whatsappLogs', id), {
            ...newItem,
            createdAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `whatsappLogs/${id}`);
        }
      }

      setWhatsappLogs((prev) => [newItem, ...prev]);
      showToast('Catatan pengiriman pengingat WhatsApp disimpan.');
    },
    [showToast, user]
  );

  const updateSubscriptionSettings = useCallback(
    async (plan: PlanId, billingCycle: BillingCycleOption, businessName?: string) => {
      if (user) {
        try {
          await updateDoc(doc(db, 'users', user.uid), {
            plan,
            billingCycle,
            ...(businessName
              ? { businessName: clampStr(businessName, FIELD_LIMITS.DISPLAY_NAME_MAX) }
              : {}),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`);
        }
      }

      setUserProfile((prev) =>
        prev
          ? {
              ...prev,
              plan,
              billingCycle,
              businessName: businessName ?? prev.businessName,
            }
          : {
              uid: user?.uid || DEMO_OWNER_ID,
              displayName: user?.displayName || 'Mode Demo',
              email: user?.email || '',
              plan,
              billingCycle,
              businessName: businessName || 'KosKu Manajemen',
            }
      );
      showToast('Pengaturan paket langganan berhasil diperbarui.');
    },
    [showToast, user]
  );

  return (
    <KosKuContext.Provider
      value={{
        user,
        authReady,
        isLoadingData,
        isAuthenticated: Boolean(user),
        userProfile,
        properties,
        rooms,
        tenants,
        contracts,
        invoices: activeBillingRows(invoices).map(inv => ({ ...inv, status: effectiveInvoiceStatus(inv, todayWita()) })),
        cancelledInvoices: invoices.filter(inv=>inv.status==='dibatalkan'),
        cancelInvoice,
        payments,
        expenses,
        guardCash,
        complaints,
        whatsappLogs,
        toast,
        dismissToast,
        showToast,
        signInWithGoogle,
        signOut,
        seedDemoToFirestore,
        addProperty,
        updateProperty, updateRoom, updateTenant, removeProperty, removeRoom, removeTenant, deactivateTenant,
        addRoom,
        updateRoomStatus,
        addTenant,
        addContract, updateContract, endContract, removeContract,
        generateMonthlyInvoices,
        recordPayment,
        addExpense,
        addGuardCashTx,
        addComplaint,
        updateComplaintStatus,
        addWhatsappLog,
        updateSubscriptionSettings,
      }}
    >
      {children}
    </KosKuContext.Provider>
  );
}

export function useKosKu(): KosKuContextValue {
  const ctx = useContext(KosKuContext);
  if (!ctx) {
    throw new Error('useKosKu harus digunakan di dalam KosKuProvider');
  }
  return ctx;
}
