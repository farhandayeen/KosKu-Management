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
