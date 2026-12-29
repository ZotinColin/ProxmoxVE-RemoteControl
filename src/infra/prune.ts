export const periods={last:'最近',hourly:'每小时',daily:'每天',weekly:'每周',monthly:'每月',yearly:'每年'}
export type Preview={volid:string,ctime:number,mark:string}
export function prunePlan(rows:Preview[],limits:Record<string,number>){
  const rules=Object.entries(periods).filter(([key])=>limits[key]>0)
  let used=0
  return [...rows].sort((a,b)=>b.ctime-a.ctime).map(row=>{
    const [key,period]=rules[0]||[]
    let reason=({protected:'已保护',remove:'将删除',renamed:'已更名',keep:'保留'} as Record<string,string>)[row.mark]??row.mark
    if(key&&row.mark==='keep'){
      reason=period+' · '+(++used)
      if(used>=limits[key]){rules.shift();used=0}
    }
    return {...row,reason}
  })
}
export const planKey=(rows:Preview[])=>JSON.stringify(rows.map(v=>[v.volid,v.ctime,v.mark]).sort())
