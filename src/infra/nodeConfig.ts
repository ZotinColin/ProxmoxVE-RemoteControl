import type {Params} from '../model.ts'

export function validIp(value:string,version?:4|6) {
  if(value.includes(':')){
    if(version===4||!/^[\da-f:.]+$/i.test(value))return false
    try{return new URL('https://['+value+']/').hostname.startsWith('[')}catch{return false}
  }
  const parts=value.split('.')
  return version!==6&&parts.length===4&&parts.every(v=>/^(0|[1-9]\d{0,2})$/.test(v)&&Number(v)<=255)
}
export function validAddress(value:string,version:4|6){
  const parts=value.split('/')
  return parts.length===2&&validIp(parts[0],version)&&/^\d{1,3}$/.test(parts[1])&&+parts[1]<=(version===4?32:128)
}
export function coordinates(raw:string){
  const s=raw.trim().replace(/%2C/ig,',')
  const match=/(?:#map=[\d.]+\/|[?&]mlat=|[?&](?:q|ll)=|\/@|^)(-?\d+(?:\.\d+)?)\s*(?:&mlon=|[,;/\s])\s*(-?\d+(?:\.\d+)?)(?:[,&\s/#]|$)/.exec(s)
  if(match&&Math.abs(+match[1])<=90&&Math.abs(+match[2])<=180)return [match[1],match[2]]
}
export function properties(value:any,defaultKey=''){
  if(typeof value==='object'&&value)return {...value}
  return Object.fromEntries(String(value||'').split(',').filter(Boolean).map(pair=>{
    const pos=pair.indexOf('=')
    return pos<0?[defaultKey,pair]:[pair.slice(0,pos),pair.slice(pos+1)]
  }))
}
export function suggestIface(type:string,used:string[]){
  const prefix=type==='vlan'?'vlan':type.endsWith('Bond')||type==='bond'?'bond':type==='OVSIntPort'?'int':'vmbr'
  let i=prefix==='vlan'?1:0
  while(used.includes(prefix+i))i++
  return prefix+i
}
export function vlanInfo(iface:string){
  const parent=/^([a-zA-Z][\w-]*)\.(\d+)$/.exec(iface)
  const tag=parent?.[2]??/^vlan(\d+)$/.exec(iface)?.[1]
  return {device:parent?.[1],tag}
}
export function validateIface(type:string,name:string){
  if(type==='bridge'||type==='OVSBridge')return /^[a-zA-Z][a-zA-Z0-9_]{0,9}$/.test(name)
  if(type==='bond'||type==='OVSBond')return /^bond\d{1,4}$/.test(name)
  if(type==='vlan')return /^[a-zA-Z][\w-]*(\.\d+)?$/.test(name)&&name.length<=15&&name.length>=2
  return /^[a-z][a-z0-9_]{1,14}$/.test(name)
}
export function validVids(raw:string){
  return raw.trim().split(/[,;\s]+/).every(part=>{
    const m=/^(\d+)(?:-(\d+))?$/.exec(part)
    if(!m)return false
    const to=Number(m[2]??m[1])
    return +m[1]>=2&&+m[1]<=to&&to<=4094
  })
}
export type Domain={domain:string,alias?:string,plugin:string,id?:string}
export function nodeDomains(config:Record<string,any>){
  const acme=properties(config.acme)
  const domains:Domain[]=String(acme.domains||'').split(/[;\s]+/).filter(Boolean).map(domain=>({domain,plugin:'standalone'}))
  for(const id of Object.keys(config).filter(k=>/^acmedomain\d+$/.test(k))){
    const item=properties(config[id],'domain')
    domains.push({id,domain:item.domain,alias:item.alias,plugin:item.plugin||'standalone'})
  }
  return {account:acme.account||'default',domains}
}
export function domainParams(config:Record<string,any>,account:string,domains:Domain[]){
  const params:Params={digest:config.digest}
  const old=nodeDomains(config).domains.map(d=>d.id).filter((id):id is string=>!!id)
  const standalone=domains.filter(d=>d.plugin==='standalone').map(d=>d.domain)
  params.acme='account='+account+(standalone.length?',domains='+standalone.join(';'):'')
  const dns=domains.filter(d=>d.plugin!=='standalone')
  const used=new Set(dns.map(d=>d.id).filter(Boolean))
  for(const item of dns){
    const id=item.id||Array.from({length:5},(_,i)=>'acmedomain'+i).find(k=>!used.has(k))
    if(!id)throw Error('DNS 验证域名已达上限')
    used.add(id)
    params[id]=item.domain+',plugin='+item.plugin+(item.alias?',alias='+item.alias:'')
  }
  const deleted=old.filter(id=>!used.has(id))
  if(deleted.length)params.delete=deleted.join(',')
  return params
}

type PackageChange=Record<string,any>
export function majorReleases(packages:PackageChange[]){
  const major=(version:string)=>parseInt(version?.replace(/^\d+:/,''),10)
  return packages.flatMap(p=>{
    const name=p.package==='base-files'?'Debian':p.package==='ceph-base'?'Ceph':''
    const from=major(p['old-version']),to=major(p['new-version'])
    return name&&Number.isFinite(from)&&Number.isFinite(to)&&from!==to?[name+' '+from+' → '+to]:[]
  })
}
export function changesText(packages:PackageChange[]){
  return packages.map(p=>{
    const before=p['old-version'],after=p['new-version']
    return (p.package+(p.arch?':'+p.arch:''))+' '+[before,after].filter(Boolean).join(' -> ')+' ('+p.action+')'
  }).join('\n')
}
export function versionReport(items:PackageChange[]){
  return items.map(p=>{
    const release=p.OldVersion&&p.CurrentState==='Installed'?p.OldVersion:'not correctly installed'
    const extra=p.RunningKernel?' (running kernel: '+p.RunningKernel+')':p.ManagerVersion?' (running version: '+p.ManagerVersion+')':''
    return p.Package+': '+release+extra
  }).join('\n')
}

export function networkSource(row:Record<string,any>){
  const network={...row}
  for(const suffix of ['','6']){
    if(network['cidr'+suffix])continue
    const address=network['address'+suffix]
    let bits=network['netmask'+suffix]
    if(!address)continue
    if(!suffix&&validIp(String(bits),4)){
      const mask=String(bits).split('.').map(b=>(+b).toString(2).padStart(8,'0')).join('')
      if(/^1*0*$/.test(mask))bits=mask.replace(/0+$/,'').length
    }
    if(address.includes('/')||bits!=null)network['cidr'+suffix]=address.includes('/')?address:address+'/'+bits
  }
  return network
}

// PVE derives the IPv4 and IPv6 address families and method from each PUT body.
// A comment-only edit must carry both unmodified prefixes too.
export function networkParams(source:Record<string,any>,values:Record<string,string>,keys:string[]){
  const params:Record<string,string>={type:values.type}
  const deleted:string[]=[]
  if(!source.iface)params.iface=values.iface
  for(const key of keys){
    const value=(values[key]??'').trim()
    const raw=source[key]
    const original=typeof raw==='boolean'?String(+raw):String(raw??'')
    if(source.iface&&value===original&&key!=='cidr'&&key!=='cidr6')continue
    if(value)params[key]=key==='bridge_vids'?value.replace(/[,;\s]+/g,' '):value
    else if(raw!=null)deleted.push(key)
  }
  if(deleted.length)params.delete=deleted.join(',')
  return params
}

export function keyArchitecture(value:string){
  return /^pve[1248][cbsp]-arm-[0-9a-f]{10}$/.test(value.trim())?'arm64':'amd64'
}
