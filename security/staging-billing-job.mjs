import test from 'node:test';
import assert from 'node:assert/strict';
import {assertTarget,planInvoices,invoiceWrites,processContract,PROJECT} from '../scripts/staging-billing-job.mjs';
const contract={id:'c1',ownerId:'owner-a',propertyId:'p1',roomId:'r1',tenantId:'t1',startDate:'2026-12-07',endDate:'2027-12-07',status:'aktif',billingCycle:'Bulanan',monthlyRent:150000};
const tenant={ownerId:'owner-a',propertyId:'p1',roomId:'r1',status:'aktif',moveInDate:'2026-12-07'};
test('strict staging target rejects production, named DB and unsafe mode',()=>{
 assert.doesNotThrow(()=>assertTarget(PROJECT,'(default)','dry-run'));
 for(const args of [['dependable-linker-s6vp2','(default)','apply'],[PROJECT,'other','apply'],[PROJECT,'(default)','']])assert.throws(()=>assertTarget(...args));
});
test('H-7, manual and server identity, legacy and cancelled replacement',async()=>{
 assert.equal((await planInvoices(contract,tenant,[],'2026-11-29')).invoices.length,0);
 const first=(await planInvoices(contract,tenant,[],'2026-11-30')).invoices[0];
 assert.equal(first.dueDate,'2026-12-07');assert.equal(first.totalAmount,150000);
 assert.equal((await planInvoices(contract,tenant,[first],'2026-12-07')).invoices.length,0);
 const replacement=(await planInvoices(contract,tenant,[{...first,status:'dibatalkan'}],'2026-12-07')).invoices[0];
 assert.notEqual(first.id,replacement.id);
 assert.equal((await planInvoices(contract,tenant,[{...first,status:'lunas',period:'Desember 2026'}],'2026-12-07')).review,true);
 assert.equal((await planInvoices(contract,{...tenant,status:'keluar'},[],'2026-12-07')).invoices.length,0);
 assert.equal((await planInvoices({...contract,status:'berakhir'},tenant,[],'2026-12-07')).invoices.length,0);
 const writes=invoiceWrites('c1',[first]);assert.equal(writes[1].currentDocument.exists,false);assert.match(writes[1].update.name,/^projects\/kosku-management-staging\//);
});
test('dry run rolls back; apply commits contract lock and create-only invoice',async()=>{
 const encode=o=>({fields:Object.fromEntries(Object.entries(o).map(([k,v])=>[k,typeof v==='number'?{integerValue:String(v)}:{stringValue:v}]))});
 const calls=[];
 const api=async(path,body)=>{calls.push({path,body});if(path===':beginTransaction')return {transaction:'tx1'};if(path.startsWith('/contracts/'))return encode(contract);if(path.startsWith('/tenants/'))return encode(tenant);if(path===':runQuery')return [];return {};};
 const dry=await processContract(api,'c1','2026-12-07','dry-run');assert.equal(dry.eligible,1);assert.equal(dry.created,0);assert.ok(!calls.some(c=>c.path===':commit'));assert.equal(calls.at(-1).path,':rollback');
 const applied=await processContract(api,'c1','2026-12-07','apply');assert.equal(applied.created,1);const commit=calls.at(-1);assert.equal(commit.path,':commit');assert.equal(commit.body.transaction,'tx1');assert.equal(commit.body.writes.length,2);
});
