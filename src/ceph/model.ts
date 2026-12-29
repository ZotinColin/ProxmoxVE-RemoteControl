import type {Item} from '../infra/shared.tsx'

export type Events={close:()=>void,reload:()=>void}
export const daemonLabels:Record<string,string>={mon:'监视器',mgr:'管理器',mds:'元数据服务'}
export const clusterPath='/cluster/ceph'
export const cephPath=(node:string)=>'/nodes/'+encodeURIComponent(node)+'/ceph'

export function setupStage(error:string) {
  return /not installed/i.test(error)?'install':/not initiali[sz]ed/i.test(error)?'configure':undefined
}
export function compareVersion(left:string='',right:string=''){
  const a=left.split('.'),b=right.split('.')
  for(let i=0;i<Math.max(a.length,b.length);i++){
    const diff=(parseInt(a[i])||0)-(parseInt(b[i])||0)
    if(diff)return diff
  }
  return 0
}
export function latestVersion(meta?:Item,exclude?:string){
  return Object.entries<Item>(meta?.node||{}).filter(([name])=>name!==exclude).map(([,v])=>v.version?.str||'').sort(compareVersion).at(-1)||''
}
export function localVersion(meta:Item|undefined,host:string='') {
  return (meta?.node?.[host]||meta?.node?.[host.split('.')[0]])?.version?.str||''
}
export function versionLabel(meta:Item|undefined,host:string,running:string){
  if(!running)return '无运行版本'
  const installed=localVersion(meta,host)
  if(installed&&compareVersion(running,installed)!==0)return running+' · 节点 '+installed
  const newest=latestVersion(meta)
  return running+(compareVersion(running,newest)<0?' · 集群最新 '+newest:'')
}
export function recommendedMinimum(size:number,initializing=false){
  return initializing?Math.floor(size/2)+1:Math.max(2,Math.round(size/2))
}

export const pgLabels=['未知','正常','处理中','警告','严重']
const groups=['','active clean','activating backfill_wait backfilling creating deep forced_backfill forced_recovery peered peering recovering recovery_wait remapped repair scrubbing snaptrim snaptrim_wait','degraded undersized','backfill_toofull backfill_unfound down incomplete inconsistent recovery_toofull recovery_unfound snaptrim_error stale']
const levels=Object.fromEntries(groups.flatMap((line,i)=>line.split(' ').map(state=>[state,i])))
export function pgSeverity(state:string){
  return Math.max(...state.split('+').map(key=>levels[key]||0))
}
export function osdCounts(status:Item){
  const osd=status.osdmap?.osdmap||status.osdmap||{}
  const total=+osd.num_osds||0,up=+osd.num_up_osds||0,inside=+osd.num_in_osds||0
  const msg=status.health?.checks?.OSD_DOWN?.summary?.message||''
  const downIn=Math.min(inside,total-up,Math.max(inside-up,Number(msg.match(/(\d+) osds? down/i)?.[1]||0)))
  return {upIn:inside-downIn,upOut:up-inside+downIn,downIn,downOut:total-up-downIn}
}

export function restartBlocks(status:Item|undefined,kind:string){
  const checks=Object.entries<Item>(status?.health?.checks||{}).filter(([,v])=>v['blocks-restart']?.[kind])
  const fatal=checks.some(([,v])=>v.severity==='HEALTH_ERR')
  return {checks,fatal,signature:JSON.stringify(checks.map(([key,v])=>[key,v.severity,v.summary?.message]).sort())}
}
export function restartPlan(meta:Item|undefined,kind:string,host:string,onlyOld:boolean){
  const list=Object.values<Item>(meta?.[kind]||{})
  return list.filter(d=>{
    const node=d.hostname||d.host||''
    const version=localVersion(meta,node)
    return (!host||host===node||host===node.split('.')[0])&&(!onlyOld||!version||version!==d.ceph_version_short)
  })
}
