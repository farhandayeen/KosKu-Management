export function sumAmounts(items: readonly { propertyId: string; amount: number }[], propertyId = 'semua'): number {
  return items.reduce((sum, item) => sum + (propertyId === 'semua' || item.propertyId === propertyId ? item.amount : 0), 0);
}
export function sumOutstanding(items: readonly { propertyId: string; status: string; totalAmount: number }[], propertyId = 'semua'): number {
  return items.reduce((sum, item) => sum + (item.status !== 'lunas' && item.status !== 'dibatalkan' && (propertyId === 'semua' || item.propertyId === propertyId) ? item.totalAmount : 0), 0);
}
export function selectReceipt<T extends { id: string; receiptNumber: string }>(payments: readonly T[], reference: string | null, selectedId: string): T | null {
  if (selectedId) return payments.find(p => p.id === selectedId) ?? null;
  if (reference) {
    const matches = payments.filter(p => p.receiptNumber === reference);
    return matches.length === 1 ? matches[0] : null;
  }
  return payments[0] ?? null;
}
