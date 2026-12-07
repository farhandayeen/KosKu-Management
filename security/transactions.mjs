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

import { sumAmounts, sumOutstanding, selectReceipt } from '../lib/financial-utils.ts';
test('financial totals reconcile across properties including zero and negative profit',()=>{
 const payments=[{propertyId:'a',amount:3200000},{propertyId:'b',amount:1000000}];
 const expenses=[{propertyId:'a',amount:500000},{propertyId:'b',amount:1200000}];
 assert.equal(sumAmounts(payments),4200000);
 assert.equal(sumAmounts(expenses),1700000);
 assert.equal(sumAmounts(payments)-sumAmounts(expenses),2500000);
 assert.equal(sumAmounts(payments,'b')-sumAmounts(expenses,'b'),-200000);
 assert.equal(sumAmounts(payments,'missing'),0);
 assert.equal(sumAmounts(payments),sumAmounts(payments,'a')+sumAmounts(payments,'b'));
 assert.equal(sumOutstanding([{propertyId:'a',status:'lunas',totalAmount:3200000},{propertyId:'a',status:'jatuh_tempo',totalAmount:500000}]),500000);
});
test('receipt selection never falls back to unrelated payment for explicit reference',()=>{
 const p=[{id:'a',receiptNumber:'KWT-A'},{id:'b',receiptNumber:'KWT-B'}];
 assert.equal(selectReceipt(p,'KWT-B','')?.id,'b');
 assert.equal(selectReceipt(p,'KWT-MISSING',''),null);
 assert.equal(selectReceipt([], 'KWT-B',''),null);
 assert.equal(selectReceipt(p,'KWT-B','a')?.id,'a');
 assert.equal(selectReceipt(p,null,'')?.id,'a');
 assert.equal(selectReceipt([...p,{id:'c',receiptNumber:'KWT-B'}],'KWT-B',''),null);
});

import {hasActiveContract} from '../lib/crud-utils.ts';
test('active and ending contracts block same tenant or room; ended contracts do not',()=>{
 const cs=[{tenantId:'t1',roomId:'r1',status:'aktif'},{tenantId:'t2',roomId:'r2',status:'akan_berakhir'},{tenantId:'t3',roomId:'r3',status:'berakhir'}];
 assert.equal(hasActiveContract(cs,'t1','r9'),true);
 assert.equal(hasActiveContract(cs,'t9','r2'),true);
 assert.equal(hasActiveContract(cs,'t3','r3'),false);
 assert.equal(hasActiveContract(cs,'t9','r9'),false);
});

import {addMonthsClamped,contractDisplayStatus,validateContractDates} from '../lib/billing-schedule.ts';
test('contract status H-30 and past end',()=>{const c={startDate:'2026-11-07',endDate:'2026-12-08',status:'aktif'};assert.equal(contractDisplayStatus(c,'2026-12-07'),'akan_berakhir');assert.equal(contractDisplayStatus(c,'2026-12-08'),'berakhir');assert.equal(contractDisplayStatus(c,'2026-10-07'),'belum_mulai');});
test('contract dates reject before move-in and incomplete cycle',()=>{assert.throws(()=>validateContractDates('2026-11-07','2026-12-08','2026-12-07','Tahunan'));assert.throws(()=>validateContractDates('2026-12-07','2027-01-07','2026-12-07','Tahunan'));assert.doesNotThrow(()=>validateContractDates('2026-12-07','2027-12-07','2026-12-07','Tahunan'));assert.equal(addMonthsClamped('2027-01-31',1),'2027-02-28');});

import {dueCycles,hasLegacyBilling,overlapsBilledCycle} from '../lib/billing-schedule.ts';
const billingCase={startDate:'2026-12-07',endDate:'2028-12-07',status:'aktif',billingCycle:'Bulanan',monthlyRent:150000};
test('individual billing H-7 and anchored due dates',()=>{
 assert.deepEqual(dueCycles(billingCase,'2026-12-07','2026-11-29'),[]);
 assert.equal(dueCycles(billingCase,'2026-12-07','2026-11-30')[0].dueDate,'2026-12-07');
 assert.equal(dueCycles(billingCase,'2026-12-07','2026-12-30').length,1);
 assert.deepEqual(dueCycles(billingCase,'2026-12-07','2026-12-31').map(x=>x.dueDate),['2026-12-07','2027-01-07']);
 assert.equal(dueCycles({...billingCase,startDate:'2026-12-12'},'2026-12-12','2027-01-05').at(-1).dueDate,'2027-01-12');
});
test('quarterly and annual full-cycle charge',()=>{
 assert.equal(dueCycles({...billingCase,billingCycle:'3 Bulanan'},'2026-12-07','2027-02-28').at(-1).amount,450000);
 assert.equal(dueCycles({...billingCase,billingCycle:'Tahunan'},'2026-12-07','2027-11-30').at(-1).amount,1800000);
});
test('invalid contract and expired or partial final cycles are not billed',()=>{
 assert.deepEqual(dueCycles({...billingCase,startDate:'2026-11-07',endDate:'2026-12-08',billingCycle:'Tahunan'},'2026-12-07','2026-12-07'),[]);
 assert.deepEqual(dueCycles({...billingCase,endDate:'2027-01-07'},'2026-12-07','2027-01-07'),[]);
 assert.deepEqual(dueCycles({...billingCase,endDate:'2027-01-08'},'2026-12-07','2027-01-07'),[]);
 assert.deepEqual(dueCycles({...billingCase,status:'berakhir'},'2026-12-07','2026-12-07'),[]);
});
test('month-end anniversary is anchored, not drifted',()=>{
 const c={...billingCase,startDate:'2027-01-31',endDate:'2027-04-30'};
 assert.equal(dueCycles(c,'2027-01-31','2027-02-21').at(-1).dueDate,'2027-02-28');
 assert.equal(dueCycles(c,'2027-01-31','2027-03-24').at(-1).dueDate,'2027-03-31');
});
test('existing overlapping invoices and ambiguous legacy periods are detected',()=>{
 const cycle=dueCycles(billingCase,'2026-12-07','2026-12-07')[0];
 assert.equal(hasLegacyBilling([{period:'Desember 2026',dueDate:'2026-12-05'}]),true);
 assert.equal(hasLegacyBilling([cycle]),false);
 assert.equal(overlapsBilledCycle(cycle,[cycle]),true);
 assert.equal(overlapsBilledCycle(cycle,[{period:'2027-01-07 / 2027-02-07',dueDate:'2027-01-07'}]),false);
});

import {activeBillingRows,invoiceRevisionKey,canCancelInvoice} from '../lib/billing-schedule.ts';
test('voided invoices leave receivables and legacy blocking; replacement identity is stable',()=>{
 const rows=[{period:'Januari 2027',dueDate:'2027-01-05',status:'dibatalkan'},{period:'Februari 2027',dueDate:'2027-02-05',status:'lunas'}];
 assert.equal(activeBillingRows(rows).length,1);
 assert.equal(hasLegacyBilling(activeBillingRows(rows)),true);
 assert.equal(hasLegacyBilling(activeBillingRows(rows.slice(0,1))),false);
 assert.equal(invoiceRevisionKey('2027-01-05',rows),'2027-01-05-revision-1');
 assert.equal(invoiceRevisionKey('2027-02-05',rows),'2027-02-05');
 assert.equal(canCancelInvoice('lunas',false),false);
 assert.equal(canCancelInvoice('belum_bayar',true),false);
 assert.equal(canCancelInvoice('dibatalkan',false),false);
 assert.equal(canCancelInvoice('jatuh_tempo',false),true);
 assert.equal(effectiveInvoiceStatus({status:'dibatalkan',dueDate:'2027-01-01'},'2027-02-01'),'dibatalkan');
 assert.equal(sumOutstanding([{propertyId:'p',status:'dibatalkan',totalAmount:100},{propertyId:'p',status:'belum_bayar',totalAmount:50}]),50);
});
