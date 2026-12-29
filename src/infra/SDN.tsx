import {useId, useState} from 'react'
import {FileDiff, Plus, RefreshCw, Trash2} from 'lucide-react'
import {enc, useApp, useQuery} from '../core'
import {Button, Field, Group, Row, Section, Sheet, State, Status} from '../ui'
import {join, Records, type Item} from './shared'
import {PathACL} from './Access'
import {stringValue} from './params'
import {idKey, kinds, objectId, parseRoute, sdnParams, sdnValues, splitList, validateSDN, type Kind, type Values} from './sdnConfig'

const root='/cluster/sdn'
const names:Record<Kind,string>={zones:'区域',controllers:'控制器',dns:'DNS 服务'}
const stages:Record<string,string>={new:'待创建',changed:'待更新',deleted:'待删除'}

export function SDNActions({after}:{after:()=>void}){
  const {run,resources}=useApp()
  const nodes=resources.filter(r=>r.type==='node')
  const [preview,show]=useState(false)
  const [selected,select]=useState('')
  const node=selected||nodes.find(n=>n.status==='online')?.node||nodes[0]?.node
  const q=useQuery<Record<string,string>>(preview&&node?root+'/dry-run':'',{node})
  return <>
    <div className="actions infra-actions">
      <Button icon={FileDiff} onClick={()=>show(true)}>按节点预演</Button>
      <Button variant="primary" onClick={()=>void run({title:'应用 SDN 配置',method:'PUT',path:root,danger:true,after,
        detail:'将应用集群 SDN 变更及各节点尚未生效的本地网络变更。当前连接可能中断。'})}>应用配置</Button>
    </div>
    {preview&&<Sheet title="SDN 变更预演" onClose={()=>show(false)}>
      <div className="stack">
        <Field label="节点"><select value={node||''} onChange={e=>select(e.target.value)}>
          {nodes.map(n=><option key={n.node}>{n.node}</option>)}
        </select></Field>
        <State {...q} retry={q.reload} empty={!node}/>
        {q.data&&!q.loading&&!q.error&&Object.entries({'frr-diff':'FRR 路由配置','interfaces-diff':'网络接口配置'}).map(([field,label])=>
          <Section title={label} key={field}>
            {q.data?.[field]?<pre className="infra-log panel pad">{q.data[field].split('\n').map((line,i)=>
              <span key={i} style={{color:line.startsWith('+')?'var(--good)':line.startsWith('-')?'var(--danger)':undefined}}>{line+'\n'}</span>)}</pre>
              :<small>没有变更</small>}
          </Section>)}
      </div>
    </Sheet>}
  </>
}

export function SDNStatus(){
  const {resources,refresh}=useApp()
  const networks=resources.filter(r=>r.type==='network').sort((a,b)=>a.node.localeCompare(b.node))
  return <Section title="运行状态" action={<Button variant="plain" icon={RefreshCw} aria-label="刷新网络状态" onClick={refresh}/>}>
    <State empty={!networks.length}/>
    <Group>{networks.map(r=><Row key={r.id} title={r.network} sub={join(r.node,r['network-type'])} end={<Status value={r.status}/>}/>)}</Group>
  </Section>
}

export function SDNObjects({kind}:{kind:Kind}){
  const id=idKey[kind], path=root+'/'+kind
  return <Records path={path} params={kind==='dns'?undefined:{pending:1}} title={names[kind]} create="添加"
    row={(item,open)=><Row title={item[id]} sub={join(kinds[kind][item.type]||item.type,item.node||item.nodes,item.bridge)}
      end={stages[item.state]} onClick={open}/>}
    details={(item,close,reload)=><SDNObject kind={kind} item={item} close={close} reload={reload}/>}/>
}

export function Pending({item}:{item:Item}){
  if(!item.state)return null
  const changes=Object.entries(item.pending||{}).filter(([key,value])=>stringValue(value)!==stringValue(item[key]))
  return <Section title={stages[item.state]}>
    <Group>{changes.map(([key,value])=><Row key={key} title={key}
      sub={(stringValue(item[key])||'未设置')+' → '+(value==='deleted'?'删除':stringValue(value))}/>)}</Group>
  </Section>
}

type EditProps={kind:Kind,item:Item,close:()=>void,reload:()=>void}
export function SDNObject(props:EditProps){
  const {kind,item,close}=props
  const id=item[idKey[kind]]
  const [type,select]=useState(item.type||Object.keys(kinds[kind])[0])
  const deleted=item.state==='deleted'
  const q=useQuery<Item>(id&&!deleted?root+'/'+kind+'/'+enc(id):'')
  if(deleted||id&&!q.data)return <Sheet title={id} onClose={close}>
    {deleted?<Pending item={item}/>:<State {...q} retry={q.reload}/>}
  </Sheet>
  const source=id?(q.data?.type?q.data:item):{}
  return <SDNForm {...props} type={id?source.type||type:type} select={select} key={type} source={source}/>
}

function SDNForm({kind,item,source,type,select,close,reload}:EditProps&{type:string,select:(s:string)=>void,source:Item}){
  const {resources,run}=useApp()
  const form=useId()
  const id=item[idKey[kind]]
  const create=!id,zone=kind==='zones',controller=kind==='controllers'
  const evpn=type==='evpn',bgp=type==='bgp',isis=type==='isis'
  const path=root+'/'+kind+(create?'':'/'+enc(id))
  const nodes=resources.filter(n=>n.type==='node').map(n=>n.node)
  const initial=sdnValues(source)
  const [v,set]=useState<Values>(()=>create?{
    ...(zone?{ipam:'pve'}:{}),...(bgp||isis?{node:nodes[0]||''}:{}),
    ...(controller&&(evpn||bgp)?{asn:'65000'}:{}),...(type==='qinq'?{'vlan-protocol':'802.1q'}:{})
  }:{...(zone?{ipam:'pve'}:{}),...initial})
  const [error,warn]=useState('')
  const done=()=>{close();reload()}
  const update=(key:string,value:string)=>{warn('');set({...v,[key]:value})}
  const list=(items:Item[]|undefined,key:string)=>items?.filter(i=>i.state!=='deleted').map(i=>String(i[key]))||[]
  const fabrics=useQuery<Item[]>(type==='vxlan'||(controller&&evpn)?root+'/fabrics/fabric':'')
  const controllers=useQuery<Item[]>(zone&&evpn?root+'/controllers':'')
  const policies=useQuery<Item[]>(controller&&!isis?root+'/route-maps':'')
  const addresses=useQuery<Item[]>(zone?root+'/ipams':'')
  const dns=useQuery<Item[]>(zone?root+'/dns':'')
  const primary=list(controllers.data,'controller')
  const target=objectId(kind,type,v)
  function save(){
    const message=validateSDN(kind,type,v,create)
    if(message){warn(message);return}
    void run({path,method:create?'POST':'PUT',title:(create?'创建':'保存')+names[kind],detail:id||target,
      params:sdnParams(kind,type,initial,v,create),after:done})
  }
  function input(key:string,label:string,placeholder='',required=false,choices?:string[],secret=false){
    const ref=form+'-'+key
    return <Field label={label+(required?' *':'')}>
      <input value={v[key]||''} required={required} placeholder={placeholder} autoCapitalize="none" autoComplete={secret?'new-password':'off'}
        type={secret?'password':'text'} list={choices?.length?ref:undefined} onChange={e=>update(key,e.target.value)}/>
      {!!choices?.length&&<datalist id={ref}>{choices.map(s=><option key={s} value={s}/>)}</datalist>}
    </Field>
  }
  const number=(key:string,label:string,min:number,max:number,required=false)=>
    <Field label={label+(required?' *':'')}><input type="number" min={min} max={max} required={required}
      value={v[key]||''} onChange={e=>update(key,e.target.value)}/></Field>
  const options=(key:string,label:string,values:Values)=>
    <Field label={label}><select value={v[key]||''} onChange={e=>update(key,e.target.value)}>
      <option value="">默认</option>{Object.entries(values).map(([k,s])=><option key={k} value={k}>{s}</option>)}
    </select></Field>
  const check=(key:string,label:string,on='1')=><label className="actions">
    <input type="checkbox" checked={v[key]===on} onChange={e=>update(key,e.target.checked?on:'')}/>{label}</label>
  function multiple(key:string,label:string,choices:string[]){
    const selected=splitList(v[key])
    if(!choices.length)return input(key,label,'用逗号分隔')
    return <div className="field"><span>{label}</span><div className="actions">
      {Array.from(new Set([...choices,...selected])).map(s=><Button key={s} aria-pressed={selected.includes(s)}
        variant={selected.includes(s)?'primary':'soft'} onClick={()=>update(key,
          (selected.includes(s)?selected.filter(n=>n!==s):[...selected,s]).join(','))}>{s}</Button>)}
    </div></div>
  }
  return <Sheet title={id||'添加'+names[kind]} onClose={close} footer={<>
    {!create&&<Button icon={Trash2} variant="danger" onClick={()=>void run({path,method:'DELETE',title:'删除'+names[kind],detail:id,danger:true,after:done})}>删除</Button>}
    <Button variant="primary" type="submit" form={form}>保存</Button>
  </>}>
    <form className="stack" id={form} onSubmit={e=>{e.preventDefault();save()}}>
      <Pending item={item}/>
      {create&&kind!=='dns'&&<Field label="类型"><select value={type} onChange={e=>select(e.target.value)}>
        {Object.entries(kinds[kind]).map(([k,label])=><option key={k} value={k}>{label}</option>)}</select></Field>}
      {!create&&<strong>{kinds[kind][type]||type}</strong>}
      {create&&!bgp&&!isis&&input(idKey[kind],names[kind]+' ID','',true)}
      {zone&&<>
        {type==='simple'&&<>
          {check('dhcp','DHCP · dnsmasq','dnsmasq')}
          {check('dedicated-vrf','独立 VRF')}
          {v['dedicated-vrf']!=='1'&&v.route&&<small className="danger-text">关闭 VRF 将移除本区域的静态路由。</small>}
          {v['dedicated-vrf']==='1'&&<Routes value={v.route} onChange={s=>update('route',s)}/>}
        </>}
        {(type==='vlan'||type==='qinq')&&input('bridge','网桥','vmbr0',true)}
        {type==='qinq'&&<>
          {number('tag','服务 VLAN',2,4094,true)}
          {options('vlan-protocol','外层协议',{'802.1q':'802.1Q','802.1ad':'802.1ad'})}
        </>}
        {type==='vxlan'&&<>
          {input('peers','对端地址','用逗号分隔')}
          {input('fabric','底层 Fabric','',false,list(fabrics.data,'id'))}
        </>}
        {evpn&&<>
          {input('controller','主控制器','',true,primary)}
          {number('vrf-vxlan','VRF-VXLAN 标记',1,16000000,true)}
          {multiple('secondary-controllers','附加控制器',primary.filter(n=>n!==v.controller))}
          <Section title="出口与路由"><div className="stack">
            {multiple('exitnodes','出口节点',nodes)}
            {input('exitnodes-primary','主出口','',false,splitList(v.exitnodes))}
            {check('exitnodes-local-routing','出口节点本地路由')}
            {check('advertise-subnets','通告子网')}
            {check('disable-arp-nd-suppression','禁用 ARP / ND 抑制')}
            {input('rt-import','导入路由目标','65000:100')}
            {input('mac','VNet MAC 地址','自动')}
          </div></Section>
        </>}
        <Section title="网络与地址"><div className="stack">
          {number('mtu','MTU',100,65000)}
          {multiple('nodes','限制节点 · 不选则全部生效',nodes)}
          {input('ipam','IPAM','pve',true,list(addresses.data,'ipam'))}
        </div></Section>
        <details open={!!(initial.dns||initial.reversedns||initial.dnszone)}>
          <summary>DNS 与反向解析</summary>
          <div className="stack pad">
            {input('dns','DNS 服务','',false,list(dns.data,'dns'))}
            {input('reversedns','反向 DNS 服务','',false,list(dns.data,'dns'))}
            {input('dnszone','DNS 区','example.com')}
          </div>
        </details>
      </>}
      {controller&&<>
        {(isis||bgp)&&<>
          {input('node','节点','',true,nodes)}
          {create&&v.node&&<small>控制器 ID · {target}</small>}
        </>}
        {isis&&<>
          {input('isis-domain','IS-IS 域','fabric',true)}
          {input('isis-net','网络实体标识 NET','49.0001.1921.6800.1001.00',true)}
          {input('isis-ifaces','接口','eno1,eno2',true)}
          {input('loopback','环回接口','lo')}
        </>}
        {(evpn||bgp)&&<>
          {number('asn','自治系统号 ASN',1,4294967295,true)}
          {evpn&&input('fabric','底层 Fabric','',false,list(fabrics.data,'id'))}
          {input('peers','对端地址','用逗号分隔',bgp)}
          {bgp?check('ebgp','使用 eBGP'):multiple('nodes','限制节点 · 不选则全部生效',nodes)}
          <Section title="路由策略"><div className="stack">
            {evpn?<>
              {input('peer-group-name','对等组名称')}
              {options('bgp-mode','BGP 模式',{auto:'自动',external:'eBGP',internal:'iBGP'})}
            </>:<>
              {input('loopback','环回接口','lo')}
              {check('bgp-multipath-as-path-relax','允许等长的不同 AS 路径参与多路径转发')}
            </>}
            {number('ebgp-multihop','eBGP 多跳',1,100)}
            {input('route-map-in','入站路由映射','',false,list(policies.data,'id'))}
            {input('route-map-out','出站路由映射','',false,list(policies.data,'id'))}
          </div></Section>
        </>}
      </>}
      {kind==='dns'&&<>
        {input('url','PowerDNS URL','https://',true)}
        {input('key','API 密钥',create?'':'留空保留原值',create,undefined,true)}
        {number('ttl','TTL（秒）',0,2147483647)}
        {input('fingerprint','证书 SHA-256 指纹')}
      </>}
      {error&&<div role="alert" className="danger-text">{error}</div>}
    </form>
  </Sheet>
}

function Routes({value='',onChange}:{value?:string,onChange:(s:string)=>void}){
  const routes=value?value.split('\n').map(parseRoute):[]
  const save=(rows:Values[])=>onChange(rows.map(r=>stringValue(r)).join('\n'))
  return <Section title="静态路由" action={<Button icon={Plus} variant="plain" onClick={()=>save([...routes,{prefix:''}])}>添加</Button>}>
    <div className="stack">{routes.map((row,i)=><div key={i} className="panel pad stack">
      {Object.entries({prefix:'目的前缀',via:'网关',iface:'出口接口',distance:'距离'}).map(([key,label])=>
        <Field key={key} label={label}><input value={row[key]||''} required={key==='prefix'}
          type={key==='distance'?'number':'text'} min={1} max={255}
          onChange={e=>{
            const next={...row,[key]:e.target.value}
            if(!next[key]&&key!=='prefix')delete next[key]
            save(routes.map((r,n)=>i===n?next:r))
          }}/></Field>)}
      <Button variant="danger" onClick={()=>save(routes.filter((_,n)=>n!==i))}>移除路由</Button>
    </div>)}</div>
  </Section>
}

export function NetworkPermissions(){
  const zones=useQuery<Item[]>(root+'/zones',{running:1})
  const nets=useQuery<Item[]>(root+'/vnets',{running:1})
  const [target,pick]=useState('')
  const first=zones.data?.[0]?.zone
  const path=target||(first?'/sdn/zones/'+first:'')
  if(!first)return <State {...zones} retry={zones.reload} empty/>
  return <>
    <Field label="授权对象"><select value={path} onChange={e=>pick(e.target.value)}>
      {(zones.data||[]).map(z=><optgroup label={z.zone} key={z.zone}>
        <option value={'/sdn/zones/'+z.zone}>{z.zone} · 整个区域</option>
        {nets.data?.filter(n=>n.zone===z.zone).map(n=><option value={'/sdn/zones/'+z.zone+'/'+n.vnet} key={n.vnet}>{join(z.zone,n.vnet)}</option>)}
      </optgroup>)}
    </select></Field>
    <State {...nets} retry={nets.reload}/>
    <PathACL key={path} path={path} vlan={path.split('/').length===5}/>
  </>
}
