import {isGuest,label,type Resource} from './model.ts'
export const tagsOf=(r:Resource)=>String(r.tags??'').split(/[;,\s]+/).filter(Boolean)
export function score(r:Resource,query:string){
  const needle=query.trim().toLowerCase()
  if(!needle)return 0
  if(r.uid?.toLowerCase()===needle||r.id.toLowerCase()===needle)return 10000
  const fields=[r.id,r.uid,r.network,r.sdn,r.vmid,label(r),r.node,r.type,r.plugintype,r.pool,r.status,...tagsOf(r)].filter(Boolean).map(v=>String(v).toLowerCase())
  let total=0
  for(const part of needle.split(/\s+/)){
    const n=Math.max(...fields.map(v=>v===part?6:v.startsWith(part)?3:v.includes(part)?1:0))
    if(!n)return -1
    total+=n
  }
  return total
}
export function groupNames(r:Resource,mode:string,split:boolean,names:Record<string,string>){
  if(mode==='tags')return tagsOf(r).length?tagsOf(r):['未标记']
  if(mode==='pool')return [r.pool||'未分配']
  if(mode==='type')return [!split&&isGuest(r)?'实例':names[r.type]]
  if(mode==='node')return [r.node||'数据中心']
  return ['']
}
