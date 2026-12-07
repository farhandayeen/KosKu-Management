export function todayWita(now = new Date()): string {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Makassar', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}
export function normalizePeriod(period: string): string {
  return period.trim().replace(/\s+/g, ' ').toLocaleLowerCase('id-ID');
}
export async function invoiceIdentity(ownerId: string, contractId: string, period: string): Promise<string> {
  const data = new TextEncoder().encode(JSON.stringify([ownerId, contractId, normalizePeriod(period)]));
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest).slice(0, 12), b => b.toString(16).padStart(2, '0')).join('');
}
export function effectiveInvoiceStatus(invoice: { status: 'lunas' | 'belum_bayar' | 'jatuh_tempo' | 'dibatalkan'; dueDate: string }, today: string): 'lunas' | 'belum_bayar' | 'jatuh_tempo' | 'dibatalkan' {
  return invoice.status === 'dibatalkan' ? 'dibatalkan' : invoice.status === 'lunas' ? 'lunas' : invoice.dueDate < today ? 'jatuh_tempo' : 'belum_bayar';
}

export async function sampleDocumentId(ownerId: string, kind: string, sourceId: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify([ownerId,kind,sourceId])));
  return 'sample-v2-' + Array.from(new Uint8Array(digest).slice(0,12), b => b.toString(16).padStart(2,'0')).join('');
}
