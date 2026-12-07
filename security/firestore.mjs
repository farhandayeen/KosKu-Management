import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {initializeTestEnvironment,assertSucceeds,assertFails} from '@firebase/rules-unit-testing';
import {doc,getDoc,setDoc,updateDoc,deleteDoc,writeBatch,serverTimestamp,Timestamp,runTransaction} from 'firebase/firestore';
test('KosKu rules',async t=>{
 const env=await initializeTestEnvironment({projectId:'demo-kosku-security',firestore:{host:'127.0.0.1',port:8080,rules:readFileSync('firestore.rules','utf8')}});
 try{
 const a=env.authenticatedContext('owner-a',{email_verified:true}).firestore();
 const b=env.authenticatedContext('owner-b',{email_verified:true}).firestore();
 const guest=env.unauthenticatedContext().firestore();
 const invoice={ownerId:'owner-a',propertyId:'property-a',roomId:'room-a',tenantId:'tenant-a',contractId:'contract-a',invoiceNumber:'INV-001',period:'2027-01',dueDate:'2027-01-10',roomAmount:1000000,extraAmount:0,totalAmount:1000000,status:'belum_bayar',createdAt:Timestamp.now(),updatedAt:Timestamp.now()};
 await env.withSecurityRulesDisabled(async c=>{const db=c.firestore();await setDoc(doc(db,'properties','property-a'),{ownerId:'owner-a'});await setDoc(doc(db,'invoices','invoice-a'),invoice);});
 const inv=doc(a,'invoices','invoice-a'), pay=doc(a,'payments','invoice-a');
 const payment={ownerId:'owner-a',propertyId:'property-a',invoiceId:'invoice-a',tenantId:'tenant-a',paymentDate:'2027-01-01',amount:1000000,method:'Transfer BCA',receiptNumber:'KWT-001',createdAt:serverTimestamp()};
 const settle=(p=payment,id='invoice-a')=>{const batch=writeBatch(a);batch.set(doc(a,'payments',id),p);batch.update(inv,{status:'lunas',updatedAt:serverTimestamp()});return batch.commit();};
 await t.test('owner read',()=>assertSucceeds(getDoc(doc(a,'properties','property-a'))));
 await t.test('other owner denied',()=>assertFails(getDoc(doc(b,'properties','property-a'))));
 await t.test('guest denied',()=>assertFails(getDoc(doc(guest,'properties','property-a'))));
 await t.test('other owner invoice denied',()=>assertFails(getDoc(doc(b,'invoices','invoice-a'))));
 await t.test('owner transfer denied',()=>assertFails(updateDoc(inv,{ownerId:'owner-b',updatedAt:serverTimestamp()})));
 await t.test('fake settlement denied',()=>assertFails(updateDoc(inv,{status:'lunas',updatedAt:serverTimestamp()})));
 await t.test('payment alone denied',()=>assertFails(setDoc(pay,payment)));
 await t.test('wrong amount denied',()=>assertFails(settle({...payment,amount:1})));
 await t.test('wrong tenant denied',()=>assertFails(settle({...payment,tenantId:'tenant-b'})));
 await t.test('wrong payment ID denied',()=>assertFails(settle(payment,'payment-b')));
 await t.test('valid settlement succeeds',()=>assertSucceeds(settle()));
 await t.test('duplicate settlement denied',()=>assertFails(settle()));
 await t.test('paid invoice rollback denied',()=>assertFails(updateDoc(inv,{status:'belum_bayar',updatedAt:serverTimestamp()})));
 await t.test('paid invoice delete denied',()=>assertFails(deleteDoc(inv)));
 await t.test('payment delete denied',()=>assertFails(deleteDoc(pay)));
 await t.test('payment edit denied',()=>assertFails(updateDoc(pay,{amount:1})));
 await t.test('concurrent settlement from two sessions commits exactly once', async () => {
 const id='invoice-race';
 await env.withSecurityRulesDisabled(async c=>{await setDoc(doc(c.firestore(),'invoices',id),{...invoice,invoiceNumber:'INV-RACE'});});
 const second=env.authenticatedContext('owner-a',{email_verified:true}).firestore();
 const attempt=db=>runTransaction(db,async tx=>{
   const ref=doc(db,'invoices',id);
   const snap=await tx.get(ref);
   if(snap.data().status==='lunas') throw new Error('Already paid');
   tx.set(doc(db,'payments',id),{...payment,invoiceId:id,receiptNumber:'KWT-RACE'});
   tx.update(ref,{status:'lunas',updatedAt:serverTimestamp()});
 });
 const results=await Promise.allSettled([attempt(a),attempt(second)]);
 assert.equal(results.filter(r=>r.status==='fulfilled').length,1);
 assert.equal((await getDoc(doc(a,'invoices',id))).data().status,'lunas');
 assert.equal((await getDoc(doc(a,'payments',id))).data().amount,invoice.totalAmount);
 });
 await t.test('CRUD room payload rejects extra id and allows valid create and edit',async()=>{
 const room={ownerId:'owner-a',propertyId:'property-a',roomNumber:'R-01',floor:1,type:'VIP AC',monthlyPrice:1500000,facilities:'WiFi',status:'kosong',createdAt:serverTimestamp(),updatedAt:serverTimestamp()};
 const ref=doc(a,'rooms','crud-room');
 await assertFails(setDoc(ref,{...room,id:'crud-room'}));
 await assertSucceeds(setDoc(ref,room));
 await assertSucceeds(updateDoc(ref,{roomNumber:'R-02',updatedAt:serverTimestamp()}));
 await assertFails(updateDoc(doc(b,'rooms','crud-room'),{roomNumber:'R-03',updatedAt:serverTimestamp()}));
 await assertSucceeds(deleteDoc(ref));
 });
 }finally{await env.cleanup();}
});
