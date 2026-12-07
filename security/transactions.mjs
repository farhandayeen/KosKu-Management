import test from 'node:test';
import assert from 'node:assert/strict';
import { todayWita, normalizePeriod, invoiceIdentity, effectiveInvoiceStatus } from '../lib/transaction-utils.ts';
test('WITA date boundary', () => assert.equal(todayWita(new Date('2026-12-07T16:00:00Z')), '2026-12-08'));
test('period normalization', () => assert.equal(normalizePeriod('  Januari   2027 '), 'januari 2027'));
test('same contract and period have the same invoice identity', async () => {
  const a = await invoiceIdentity('owner','contract','Januari 2027');
  assert.equal(a, await invoiceIdentity('owner','contract',' januari   2027 '));
  assert.match(a, /^[0-9a-f]{24}$/);
  assert.notEqual(a, await invoiceIdentity('owner','contract','Februari 2027'));
  assert.notEqual(a, await invoiceIdentity('other','contract','Januari 2027'));
});
test('paid invoices remain paid; overdue begins after due date', () => {
  assert.equal(effectiveInvoiceStatus({status:'lunas',dueDate:'2026-12-01'},'2026-12-07'),'lunas');
  assert.equal(effectiveInvoiceStatus({status:'belum_bayar',dueDate:'2026-12-06'},'2026-12-07'),'jatuh_tempo');
  assert.equal(effectiveInvoiceStatus({status:'jatuh_tempo',dueDate:'2026-12-07'},'2026-12-07'),'belum_bayar');
});

import { escapeCsvCell, buildWhatsappHref } from '../lib/format.ts';
import { sampleDocumentId } from '../lib/transaction-utils.ts';
test('CSV neutralizes formula strings and escapes quotes', () => {
  assert.equal(escapeCsvCell('=1+1'), `"'=1+1"`);
  assert.equal(escapeCsvCell('  @SUM(1)'), `"'  @SUM(1)"`);
  assert.equal(escapeCsvCell(-500), '"-500"');
  assert.equal(escapeCsvCell('a"b'), '"a""b"');
});
test('WhatsApp fails closed outside production', () => {
  const before = process.env.NEXT_PUBLIC_APP_ENV;
  try { process.env.NEXT_PUBLIC_APP_ENV = 'staging'; assert.equal(buildWhatsappHref('0812345678','test'), '#whatsapp-disabled-in-staging'); }
  finally { if (before === undefined) delete process.env.NEXT_PUBLIC_APP_ENV; else process.env.NEXT_PUBLIC_APP_ENV = before; }
});
test('sample IDs are stable and account scoped', async () => {
  const a = await sampleDocumentId('owner','prop','p1');
  assert.equal(a, await sampleDocumentId('owner','prop','p1'));
  assert.notEqual(a, await sampleDocumentId('other','prop','p1'));
  assert.match(a, /^sample-v2-[a-f0-9]{24}$/);
});
