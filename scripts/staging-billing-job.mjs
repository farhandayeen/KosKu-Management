import {pathToFileURL} from 'node:url';
import {dueCycles,activeBillingRows,hasLegacyBilling,overlapsBilledCycle,invoiceRevisionKey,validateContractDates} from '../lib/billing-schedule.ts';
import {invoiceIdentity,todayWita} from '../lib/transaction-utils.ts';
export const PROJECT='kosku-management-staging';
export const DATABASE='(default)';
const prefix='projects/'+PROJECT+'/databases/'+DATABASE+'/documents';
const endpoint='https://firestore.googleapis.com/v1/'+prefix;
const safeId=s=>typeof s==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(s);
export function assertTarget(project,database,mode){
 if(project!==PROJECT||database!==DATABASE||!['dry-run','apply'].includes(mode))throw Error('Unsafe or missing staging configuration');
}
export async function planInvoices(contract,tenant,history,today){
 if(!contract||!safeId(contract.id)||!safeId(contract.ownerId)||!safeId(contract.propertyId)||!safeId(contract.roomId)||!safeId(contract.tenantId))return {review:true,invoices:[]};
 if(!tenant||tenant.ownerId!==contract.ownerId||tenant.status!=='aktif'||tenant.roomId!==contract.roomId||tenant.propertyId!==contract.propertyId)return {review:true,invoices:[]};
 if(contract.status==='berakhir'||contract.endDate<=today)return {review:false,invoices:[]};
 try{validateContractDates(contract.startDate,contract.endDate,tenant.moveInDate,contract.billingCycle);}catch{return {review:true,invoices:[]};}
 const active=activeBillingRows(history);
 if(hasLegacyBilling(active))return {review:true,invoices:[]};
 const invoices=[];
 for(const cycle of dueCycles(contract,tenant.moveInDate,today)){
  if(overlapsBilledCycle(cycle,active))continue;
  const suffix=await invoiceIdentity(contract.ownerId,contract.id,invoiceRevisionKey(cycle.dueDate,history));
  invoices.push({id:'inv-'+suffix,ownerId:contract.ownerId,propertyId:contract.propertyId,roomId:contract.roomId,tenantId:contract.tenantId,contractId:contract.id,invoiceNumber:'INV/'+cycle.dueDate.slice(0,4)+'/'+suffix,period:cycle.period,dueDate:cycle.dueDate,roomAmount:cycle.amount,extraAmount:0,totalAmount:cycle.amount,status:'belum_bayar'});
 }
 return {review:false,invoices};
}
const decode=d=>Object.fromEntries(Object.entries(d?.fields??{}).map(([k,v])=>[k,v.stringValue??(v.integerValue!==undefined?Number(v.integerValue):v.doubleValue??v.booleanValue??v.timestampValue)]));
const encode=d=>Object.fromEntries(Object.entries(d).map(([k,v])=>[k,typeof v==='string'?{stringValue:v}:{integerValue:String(v)}]));
const stamp=fieldPath=>({fieldPath,setToServerValue:'REQUEST_TIME'});
export function invoiceWrites(contractId,invoices){
 if(!safeId(contractId)||invoices.some(i=>!safeId(i.id)||i.contractId!==contractId))throw Error('Invalid write path');
 return [{transform:{document:prefix+'/contracts/'+contractId,fieldTransforms:[stamp('updatedAt')]},currentDocument:{exists:true}},...invoices.map(({id,...data})=>({update:{name:prefix+'/invoices/'+id,fields:encode(data)},updateTransforms:[stamp('createdAt'),stamp('updatedAt')],currentDocument:{exists:false}}))];
}
export async function processContract(api,id,today,mode){
 if(!safeId(id)||!['dry-run','apply'].includes(mode))throw Error('Invalid contract or mode');
 const {transaction}=await api(':beginTransaction',{options:{readWrite:{}}});
 let committed=false;
 try{
  const suffix='?transaction='+encodeURIComponent(transaction);
  const doc=await api('/contracts/'+id+suffix);
  const contract={...decode(doc),id};
  if(contract.status==='berakhir'||contract.endDate<=today)return {created:0,eligible:0,review:false};
  if(!safeId(contract.tenantId)||!safeId(contract.ownerId))return {created:0,eligible:0,review:true};
  const tenant=await api('/tenants/'+contract.tenantId+suffix,undefined,true);
  const filter=(fieldPath,value)=>({fieldFilter:{field:{fieldPath},op:'EQUAL',value:{stringValue:value}}});
  const rows=await api(':runQuery',{transaction,structuredQuery:{from:[{collectionId:'invoices'}],where:{compositeFilter:{op:'AND',filters:[filter('ownerId',contract.ownerId),filter('contractId',id)]}}}});
  const history=rows.filter(r=>r.document).map(r=>decode(r.document));
  const plan=await planInvoices(contract,tenant?decode(tenant):null,history,today);
  if(mode==='apply'&&plan.invoices.length){
   await api(':commit',{transaction,writes:invoiceWrites(id,plan.invoices)});committed=true;
  }
  return {created:committed?plan.invoices.length:0,eligible:plan.invoices.length,review:plan.review};
 }finally{if(!committed)await api(':rollback',{transaction}).catch(()=>{});}
}
async function main(){
 const mode=process.env.KOSKU_BILLING_MODE;
 assertTarget(process.env.KOSKU_BILLING_PROJECT,process.env.KOSKU_BILLING_DATABASE,mode);
 if(process.env.FIRESTORE_EMULATOR_HOST||!process.env.CLOUD_RUN_JOB)throw Error('Cloud Run staging job required');
 const metadata=async path=>{
  const response=await fetch('http://metadata.google.internal/computeMetadata/v1/'+path,{headers:{'Metadata-Flavor':'Google'},signal:AbortSignal.timeout(10000)});
  if(!response.ok)throw Error('Metadata request failed');
  return response;
 };
 if((await(await metadata('project/project-id')).text()).trim()!==PROJECT)throw Error('Cloud Run project mismatch');
 if((await(await metadata('instance/service-accounts/default/email')).text()).trim()!=='kosku-billing-job@'+PROJECT+'.iam.gserviceaccount.com')throw Error('Unexpected service identity');
 const {access_token}=await(await metadata('instance/service-accounts/default/token')).json();
 if(!access_token)throw Error('No service token');
 const api=async(path,body,allowMissing=false)=>{
  const r=await fetch(endpoint+path,{method:body===undefined?'GET':'POST',headers:{Authorization:'Bearer '+access_token,'Content-Type':'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)}),signal:AbortSignal.timeout(30000)});
  if(allowMissing&&r.status===404)return null;
  if(!r.ok)throw Error('Firestore request failed: '+r.status);
  return r.json();
 };
 const today=todayWita();
 let pageToken='',scanned=0,created=0,eligible=0,review=0,failed=0;
 do{
  const page=await api('/contracts?pageSize=100'+(pageToken?'&pageToken='+encodeURIComponent(pageToken):''));
  for(const d of page.documents??[]){
   const id=d.name.split('/').at(-1);scanned++;
   try{const result=await processContract(api,id,today,mode);created+=result.created;eligible+=result.eligible;review+=Number(result.review);}
   catch{failed++;}
  }
  pageToken=page.nextPageToken??'';
 }while(pageToken);
 console.log(JSON.stringify({project:PROJECT,date:today,mode,scanned,eligible,created,review,failed}));
 if(failed)process.exitCode=1;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main().catch(()=>{console.error('Staging billing job failed safely. Check configuration and permissions.');process.exitCode=1;});
