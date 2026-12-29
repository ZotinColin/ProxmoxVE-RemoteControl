import type {Params} from '../model.ts'
export type Values=Record<string,string>
export function props(value:unknown,first=''):Values {
  const pairs:Values={}
  for(const part of String(value??'').split(',')){
    const cut=part.indexOf('=')
    if(cut>0)pairs[part.slice(0,cut)]=part.slice(cut+1)
    else if(first&&part)pairs[first]=part
  }
  return pairs
}
export function propString(values:Values,first='') {
  const parts=Object.entries(values).filter(([k,v])=>k!==first&&v!=null&&v!=='').map(([k,v])=>k+'='+v)
  if(first&&values[first])parts.unshift(values[first])
  return parts.join(',')
}
export function subset(v:Values,prefix:string) {
  return Object.fromEntries(Object.entries(v).filter(([k])=>k.startsWith(prefix)).map(([k,val])=>[k.slice(prefix.length),val]))
}
export function addresses(v:Values) {
  const out:Values={}
  for(const suffix of ['','6']){
    const mode=v['mode'+suffix]
    if(mode==='static'){
      out['ip'+suffix]=v['ip'+suffix]
      out['gw'+suffix]=v['gw'+suffix]
    } else if(mode) out['ip'+suffix]=mode
  }
  return out
}
export const models=['virtio','e1000','e1000-82540em','e1000-82544gc','e1000-82545em','e1000e','i82551','i82557b','i82559er','ne2k_isa','ne2k_pci','pcnet','rtl8139','vmxnet3']
export function nicValue(vm:boolean,raw:string,v:Values) {
  const n=props(raw,'model')
  for(const key of [...models,'ip','gw','ip6','gw6','macaddr','hwaddr','model','queues'])delete n[key]
  if(vm){
    n.model=v.model
    n.macaddr=v.mac
    if(v.model==='virtio')n.queues=v.queues
  } else Object.assign(n,{name:v.iface,hwaddr:v.mac,'host-managed':v['host-managed']},addresses(v))
  for(const k of ['tag','bridge','rate','mtu'])n[k]=v[k]
  n.firewall=v.firewall||'0'
  n.link_down=v.link_down||'0'
  return propString(n)
}
export function computeValues(vm:boolean,v:Values,c:Record<string,string|number>={}) {
  const out:Values={}
  for(const k of ['cores','cpulimit','cpuunits','memory',...(vm?['vcpus','numa','affinity','sockets','balloon','shares','allow-ksm']:['swap'])])if(k in v)out[k]=v[k]
  if(vm&&'cpu' in v) {
    const current=props(c.cpu,'cputype')
    const flags=Object.entries(subset(v,'flag.')).filter(([,sign])=>sign).map(([flag,sign])=>sign+flag).join(';')
    out.cpu=propString({...current,cputype:v.cpu,flags},'cputype')
  }
  if(vm&&'memory' in v&&String(c.memory).includes('='))out.memory=propString({...props(c.memory,'current'),current:v.memory},'current')
  return out
}
export function diskValue(vm:boolean,v:Values,raw=''){
  const first=vm?'file':'volume'
  const current=props(raw,first)
  const value={...current,...subset(v,'disk.')}
  if(vm&&!raw&&v.source){
    value.file=v.storage+':0'
    value['import-from']=v.source
  } else if(!raw)value[first]=v.existing||v.storage+':'+v.size
  if(vm&&v.format&&!v.existing)value.format=v.format
  if(!vm&&v.mounts)value.mountoptions=Object.keys(subset(v,'opt.')).join(';')
  if(!vm&&v.mapping==='pass')value.idmap='passthrough'
  if(!vm&&v.mapping==='yes'){
    const mappings=Object.entries(subset(v,'maptype.')).map(([i,type])=>[type,v['ct.'+i],v['host.'+i],v['count.'+i]].join(':'))
    value.idmap=mappings.join(';')
  }
  return propString(value,first)
}
export function readBackup(raw:string) {
  const config:Values={},stores=new Set<string>()
  for(const line of raw.split('\n')){
    const entry=line.match(/^([^:]+):\s*(\S+)\s*$/)
    if(!entry)continue
    const [,key,val]=entry
    if(key==='#qmdump#map')stores.add(val.split(':')[2]||'')
    else config[key]=val
  }
  return {config,uid:props(config.meta).uid,stores:[...stores]}
}
export function restoreOptions(vm:boolean,volume:string,v:Values,replace:boolean,live:boolean):Params {
  const out:Params={vmid:v.vmid,storage:v.storage||undefined,force:replace,unique:!!v.unique,
    ...(vm?{archive:volume}:{ostemplate:volume,restore:true}),...(vm&&live?{'live-restore':true}:{start:!!v.start})}
  for(const key of ['bwlimit','cores','memory',vm?'name':'hostname',vm?'sockets':'unprivileged'])if(v[key])out[key]=v[key]
  if(v.ha)out['ha-managed']=true
  if(replace&&v.mismatch)out['allow-identity-mismatch']=true
  return out
}
export function validKeys(text:string) {
  return text.trim().split(/\r?\n/).every(line=>!line.trim()||/^(?:ssh-(?:rsa|dss|ed25519)|ecdsa-sha2-nistp(?:256|384|521)|sk-(?:ssh-ed25519|ecdsa-sha2-nistp256)@openssh\.com)\s+[\w+/]+={0,2}(?:\s+.*)?$/.test(line.trim()))
}
