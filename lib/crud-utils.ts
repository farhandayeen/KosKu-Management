export function hasActiveContract(contracts: readonly {tenantId:string;roomId:string;status:string}[],tenantId:string,roomId:string):boolean {
 return contracts.some(c=>c.status!=='berakhir' && (c.tenantId===tenantId || c.roomId===roomId));
}
