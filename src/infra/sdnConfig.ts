import type {Params} from '../model.ts'
import {stringValue} from './params.ts'

export type Values=Record<string,string>
export type Kind='zones'|'controllers'|'dns'
export const idKey={zones:'zone',controllers:'controller',dns:'dns'}
export const kinds:Record<Kind,Record<string,string>>={
  zones:{simple:'Simple',vlan:'VLAN',qinq:'QinQ',vxlan:'VXLAN',evpn:'EVPN'},
  controllers:{evpn:'EVPN',bgp:'BGP',isis:'IS-IS'},dns:{powerdns:'PowerDNS'}
}
export const splitList=(s='')=>s.split(/[\s,;，]+/).filter(Boolean)
export const parseRoute=(route:string)=>Object.fromEntries(route.split(',').map(pair=>pair.split('='))) as Values

export function sdnValues(source:Record<string,unknown>):Values {
  const result:Values={}
  for(const [key,value] of Object.entries(source)) {
    if(key==='key'||key==='pending'||value==null)continue
    const field=key==='bgp-multipath-as-relax'?'bgp-multipath-as-path-relax':key
    result[field]=Array.isArray(value)?value.map(stringValue).join(key==='route'?'\n':','):stringValue(value)
  }
  return result
}

export function objectId(kind:Kind,type:string,v:Values){
  return (kind==='controllers'&&(type==='bgp'||type==='isis')?type+(v.node||'').trim():v[idKey[kind]]||'').trim()
}

export function sdnParams(kind:Kind,type:string,initial:Values,values:Values,create:boolean):Params{
  const params:Params=create?{type,[idKey[kind]]:objectId(kind,type,values)}:{digest:initial.digest}
  const remove:string[]=[]
  for(const [key,raw] of Object.entries(values)){
    if(key===idKey[kind]||key==='type'||key==='digest'||key==='state')continue
    let value=raw.trim()
    if(key==='route'&&values['dedicated-vrf']!=='1')value=''
    if(value===initial[key])continue
    if(['nodes','peers','exitnodes','isis-ifaces','secondary-controllers','rt-import'].includes(key))value=splitList(value).join(',')
    if(!value){
      if(initial[key]&&key!=='key')remove.push(key)
      continue
    }
    params[key]=key==='secondary-controllers'?splitList(value):key==='route'?value.split('\n'):value
  }
  if(remove.length)params.delete=remove.join(',')
  return params
}

export function validateSDN(kind:Kind,type:string,v:Values,create:boolean){
  const id=objectId(kind,type,v)
  if((type==='bgp'||type==='isis')&&!v.node?.trim())return '请选择节点。'
  if(type==='bgp'&&!splitList(v.peers).length)return '请至少填写一个 BGP 对端地址。'
  if(create&&kind==='zones'&&!/^[a-zA-Z][a-zA-Z0-9]{1,7}$/.test(id))return '区域 ID 为 2 至 8 位字母或数字，首位须为字母。'
  if(create&&kind==='controllers'&&(!/^[a-zA-Z][a-zA-Z0-9_-]*[a-zA-Z0-9]$/.test(id)||id.length>64))return '控制器 ID 须以字母开头，以字母或数字结尾，最长 64 位。'
  if(type==='isis'){
    if(!/^[a-zA-Z0-9][a-zA-Z0-9_.-]*$/.test(v['isis-domain']?.trim()))return 'IS-IS 域名格式不正确。'
    if(!/^[a-f0-9]{2}(\.[a-f0-9]{4}){3,9}\.[a-f0-9]{2}$/i.test(v['isis-net']?.trim()))return 'NET 格式示例为 49.0001.1921.6800.1001.00。'
    if(!splitList(v['isis-ifaces']).length)return '请至少填写一个 IS-IS 接口。'
  }
  if(type==='evpn'&&kind==='zones'){
    if(!v.controller?.trim()||!v['vrf-vxlan'])return '请填写主控制器和 VRF-VXLAN 标记。'
    if(splitList(v['secondary-controllers']).includes(v.controller))return '附加控制器不能与主控制器相同。'
    if(v['exitnodes-primary']&&!splitList(v.exitnodes).includes(v['exitnodes-primary']))return '请将主出口加入出口节点列表。'
  }
  if(type==='simple'&&v['dedicated-vrf']==='1'&&v.route){
    for(const entry of v.route.split('\n')){
      const {prefix,via,iface}=parseRoute(entry)
      if(!prefix?.includes('/'))return '请填写静态路由目的前缀及掩码长度。'
      if(!via&&!iface)return '每条静态路由至少需要网关或出口接口。'
      if(!iface&&/^fe[89ab][0-9a-f]:/i.test(via))return 'IPv6 链路本地网关还需指定出口接口。'
    }
  }
}
