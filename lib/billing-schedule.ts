export function validDate(s:string):boolean {return /^\d{4}-\d{2}-\d{2}$/.test(s)&&!Number.isNaN(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;}
export function addMonthsClamped(s:string,months:number):string {const d=new Date(s+'T00:00:00Z');const day=d.getUTCDate();d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()+months);const last=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate();d.setUTCDate(Math.min(day,last));return d.toISOString().slice(0,10);}
export function cycleMonths(cycle:string):number {if(cycle==='Bulanan')return 1;if(cycle==='3 Bulanan')return 3;if(cycle==='Tahunan')return 12;throw new Error('Siklus tidak valid.');}
export function validateContractDates(start:string,end:string,moveIn:string,cycle:string):void {if(!validDate(start)||!validDate(end)||!validDate(moveIn)||start<moveIn||end<=start)throw new Error('Tanggal mulai tidak boleh sebelum tanggal masuk; tanggal akhir harus setelah mulai.');if(end<addMonthsClamped(start,cycleMonths(cycle)))throw new Error('Masa kontrak lebih pendek dari satu siklus pembayaran.');}
export function contractDisplayStatus(c:{startDate:string;endDate:string;status:string},today:string):'aktif'|'akan_berakhir'|'berakhir'|'belum_mulai' {if(c.status==='berakhir'||today>=c.endDate)return 'berakhir';if(today<c.startDate)return 'belum_mulai';return Date.parse(c.endDate)-Date.parse(today)<=30*86400000?'akan_berakhir':'aktif';}

export type ScheduledCycle={dueDate:string;endDate:string;issueDate:string;period:string;amount:number};
type BillingContract={startDate:string;endDate:string;status:string;billingCycle:string;monthlyRent:number};
export function dueCycles(c:BillingContract,moveIn:string,today:string):ScheduledCycle[]{
 if(c.status==='berakhir'||!validDate(today)||today>=c.endDate)return [];
 try{validateContractDates(c.startDate,c.endDate,moveIn,c.billingCycle);}catch{return [];}
 const months=cycleMonths(c.billingCycle);
 const amount=c.monthlyRent*months;
 // Match existing invoice validation limits; never truncate a charge.
 if(!Number.isSafeInteger(amount)||amount<=0||amount>100000000) return [];
 const result:ScheduledCycle[]=[];
 for(let n=0;n<12000;n+=months){
   const dueDate=addMonthsClamped(c.startDate,n),endDate=addMonthsClamped(c.startDate,n+months);
   if(endDate>c.endDate)break;
   const issueDate=new Date(Date.parse(dueDate)-7*86400000).toISOString().slice(0,10);
   if(issueDate>today)break;
   // No automatic historical backfill. A currently running cycle may be issued late.
   if(today<endDate)result.push({dueDate,endDate,issueDate,period:dueDate+' / '+endDate,amount});
 }
 return result;
}
// Unknown legacy coverage cannot safely be reconciled automatically.
export function hasLegacyBilling(rows:readonly {period:string;dueDate:string}[]):boolean{
 return rows.some(r=>{const m=/^(\d{4}-\d{2}-\d{2}) \/ (\d{4}-\d{2}-\d{2})$/.exec(r.period);return !m||!validDate(m[1])||!validDate(m[2])||m[2]<=m[1]||m[1]!==r.dueDate;});
}
export function overlapsBilledCycle(cycle:ScheduledCycle,rows:readonly {period:string;dueDate:string}[]):boolean{
 return rows.some(r=>{const [start,end]=r.period.split(' / ');return validDate(start)&&validDate(end)&&start<cycle.endDate&&cycle.dueDate<end;});
}

export function activeBillingRows<T extends {status:string}>(rows:readonly T[]):T[]{return rows.filter(r=>r.status!=='dibatalkan');}
export function invoiceRevisionKey(dueDate:string,rows:readonly {dueDate:string;status:string}[]):string{
 const revision=rows.filter(r=>r.status==='dibatalkan'&&r.dueDate===dueDate).length;
 return revision?dueDate+'-revision-'+revision:dueDate;
}
export function canCancelInvoice(status:string,hasPayment:boolean):boolean{return (status==='belum_bayar'||status==='jatuh_tempo')&&!hasPayment;}
