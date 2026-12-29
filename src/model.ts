export type Resource = {
  id:string, type:string, node:string, vmid?:number, name?:string, storage?:string,
  status?:string, [key:string]:any
}
export type Params = Record<string,string|number|boolean|string[]|undefined>
export type Profile = {id:string,name:string,url:string,user:string,token:boolean,remember:boolean,fingerprint?:string}
export type Page =
  | {kind:'guest'|'node'|'storage'|'firewall',resource:Resource,initial?:string}
  | {kind:'console',resource:Resource,cmd?:'upgrade'|'ceph_install',opts?:string}
  | {kind:'create',type:'qemu'|'lxc',node?:string}
  | {kind:'datacenter',initial?:string} | {kind:'more',category:string,initial?:string}
  | {kind:'tasks',node:string,vmid?:number}
  | {kind:'task',node:string,upid:string}
  | {kind:'restore',node:string,volume:string,type:'qemu'|'lxc'}

export const enc = (s:string|number) => encodeURIComponent(s)
export function resourcePath(r:Resource) {
  const base = '/nodes/'+enc(r.node)
  if (r.type === 'node') return base
  if (r.type === 'storage') return base+'/storage/'+enc(r.storage!)
  return base+'/'+r.type+'/'+enc(r.vmid!)
}
export const label = (r:Resource) => r.name || r.storage || r.network || r.sdn || (r.type==='pool'&&r.pool) || (r.vmid ? r.type.toUpperCase()+' '+r.vmid : r.node)
export const isGuest = (r:Resource) => r.type==='qemu'||r.type==='lxc'
export const isOn = (r:Resource) => ['running','online','available','active'].includes(r.status || '')
export function bytes(n?:number) {
  if (n==null || !Number.isFinite(+n) || n<0) return '—'
  const unit = Math.min(5, Math.max(0, Math.floor(Math.log2(n)/10)))
  return +(n/1024**unit).toFixed(1)+' '+['B','KiB','MiB','GiB','TiB','PiB'][unit]
}
export const percent = (ratio?:number) => ratio==null || !Number.isFinite(+ratio) ? '—' : +(ratio*100).toFixed(1)+'%'
export function duration(seconds?:number,compact=false) {
  if (seconds==null || !Number.isFinite(+seconds) || seconds<0) return '—'
  const d=Math.floor(seconds/86400), h=Math.floor(seconds/3600)%24, m=Math.floor(seconds/60)%60, s=Math.floor(seconds%60)
  const [day,hour,minute,second]=compact?['d','h','m','s']:[' 天',' 小时',' 分',' 秒']
  return d ? d+day+' '+h+hour : h ? h+hour+' '+m+minute : m ? m+minute+' '+s+second : s+second
}
export const timestamp = (unix?:number) => unix ? new Date(+unix*1000).toLocaleString('zh-CN',{hour12:false}) : '—'
export const clock = (time:number, seconds=false) => new Date(time).toLocaleTimeString('zh-CN',{hourCycle:'h23',hour:'2-digit',minute:'2-digit',second:seconds?'2-digit':undefined})
export const listParams = (params:Params={}) => Object.fromEntries(Object.entries(params).filter(([,v])=>v!==undefined).map(([k,v])=>[k,typeof v==='boolean'?+v:v]))
export const taskNode = (upid:string) => upid.split(':')[1]
export const terminalFrame = (text:string) => '0:'+new TextEncoder().encode(text).length+':'+text
