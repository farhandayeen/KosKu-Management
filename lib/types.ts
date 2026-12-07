export type PlanId = 'starter' | 'pro' | 'korporat';
export type BillingCycleOption = 'bulanan' | 'tahunan';

export const FIELD_LIMITS = {
  ID_MAX: 128,
  NAME_MAX: 100,
  DISPLAY_NAME_MAX: 120,
  ADDRESS_MAX: 250,
  CITY_MAX: 60,
  PHONE_MAX: 24,
  ROOM_NUMBER_MAX: 20,
  FACILITIES_MAX: 200,
  NOTES_MAX: 200,
  RESOLUTION_MAX: 250,
  COMPLAINT_TITLE_MAX: 120,
  MESSAGE_PREVIEW_MAX: 500,
} as const;

export const ID_PATTERN = /^[a-zA-Z0-9_-]+$/;
export const PHONE_PATTERN = /^[0-9+\-\s]+$/;
export const NIK_LAST4_PATTERN = /^[0-9]{4}$/;

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  plan: PlanId;
  billingCycle: BillingCycleOption;
  businessName?: string;
  whatsappSenderName?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Property {
  id: string;
  ownerId: string;
  name: string;
  address: string;
  city: string;
  totalRooms: number;
  guardName: string;
  guardPhone: string;
  imageKey?: 'menteng' | 'kemang' | 'dago';
  createdAt?: string;
  updatedAt?: string;
}

export type RoomType = 'Reguler' | 'VIP AC' | 'Paviliun' | 'Eksekutif';
export type RoomStatus = 'terisi' | 'kosong' | 'perbaikan';

export interface Room {
  id: string;
  ownerId: string;
  propertyId: string;
  roomNumber: string;
  floor: number;
  type: RoomType;
  monthlyPrice: number;
  facilities: string;
  status: RoomStatus;
}

export type TenantStatus = 'aktif' | 'keluar';

export interface Tenant {
  id: string;
  ownerId: string;
  propertyId: string;
  roomId: string;
  fullName: string;
  phone: string;
  nikLast4: string;
  occupation: string;
  emergencyContact: string;
  moveInDate: string;
  status: TenantStatus;
}

export type ContractBillingCycle = 'Bulanan' | '3 Bulanan' | 'Tahunan';
export type ContractStatus = 'aktif' | 'akan_berakhir' | 'berakhir';

export interface Contract {
  id: string;
  ownerId: string;
  propertyId: string;
  roomId: string;
  tenantId: string;
  startDate: string;
  endDate: string;
  billingCycle: ContractBillingCycle;
  monthlyRent: number;
  depositAmount: number;
  status: ContractStatus;
}

export type InvoiceStatus = 'belum_bayar' | 'jatuh_tempo' | 'lunas' | 'dibatalkan';

export interface Invoice {
  id: string;
  ownerId: string;
  propertyId: string;
  roomId: string;
  tenantId: string;
  contractId: string;
  invoiceNumber: string;
  period: string;
  dueDate: string;
  roomAmount: number;
  extraAmount: number;
  totalAmount: number;
  status: InvoiceStatus;
  cancelReason?: string;
  cancelledBy?: string;
  cancelledAt?: { seconds: number; nanoseconds: number };
}

export type PaymentMethod = 'Transfer BCA' | 'Transfer Mandiri' | 'QRIS' | 'Tunai Penjaga';

export interface Payment {
  id: string;
  ownerId: string;
  propertyId: string;
  invoiceId: string;
  tenantId: string;
  paymentDate: string;
  amount: number;
  method: PaymentMethod;
  guardName?: string;
  notes?: string;
  receiptNumber: string;
}

export type ExpenseCategory =
  | 'Listrik PLN'
  | 'Air PDAM'
  | 'Internet WiFi'
  | 'Kebersihan'
  | 'Perbaikan'
  | 'Gaji Penjaga';

export interface Expense {
  id: string;
  ownerId: string;
  propertyId: string;
  category: ExpenseCategory;
  description: string;
  expenseDate: string;
  amount: number;
  recordedBy: string;
}

export type GuardCashType = 'terima_tunai' | 'operasional' | 'setor_pemilik';

export interface GuardCashTx {
  id: string;
  ownerId: string;
  propertyId: string;
  guardName: string;
  type: GuardCashType;
  amount: number;
  txDate: string;
  notes: string;
}

export type ComplaintCategory = 'AC & Listrik' | 'Air & Pipa' | 'WiFi' | 'Kebersihan' | 'Keamanan';
export type ComplaintPriority = 'rendah' | 'sedang' | 'tinggi';
export type ComplaintStatus = 'baru' | 'diproses' | 'selesai';

export interface Complaint {
  id: string;
  ownerId: string;
  propertyId: string;
  roomId: string;
  tenantId: string;
  title: string;
  category: ComplaintCategory;
  priority: ComplaintPriority;
  status: ComplaintStatus;
  assignedGuard: string;
  resolutionNotes: string;
  createdDate: string;
}

export interface WhatsappLog {
  id: string;
  ownerId: string;
  propertyId: string;
  tenantId: string;
  invoiceId: string;
  phone: string;
  messagePreview: string;
  sentDate: string;
}
