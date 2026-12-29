import {useState} from 'react'
import {RefreshCw} from 'lucide-react'
import {enc,label,useApp,useQuery} from '../core'
import {Button,Facts,Field,Group,Row,Section,Sheet,State} from '../ui'
import {choice,Editor,flag,join,names,Records,text,yesNo,type Input,type Item} from './shared'
import {Pending} from './SDN'
import {pack,Rows,unpack} from './Rows'
import {stringValue} from './params'

const root='/cluster/sdn'
const labels:Item={vnets:'VNet',subnets:'子网',ipams:'IPAM'}
const ids:Item={vnets:'vnet',subnets:'subnet',ipams:'ipam'}
export function Networks({kind}:{kind:string}){
  const [selected,choose]=useState('')
  const sub=kind==='subnets'
  const q=useQuery<Item[]>(sub?root+'/vnets':'',{pending:1})
  const vnet=selected||q.data?.[0]?.vnet
  const path=root+'/'+(sub?'vnets/'+enc(vnet)+'/subnets':kind)
  return <>
    {sub&&<>
      <State {...q} empty={!q.data?.length} retry={q.reload}/>
      <Field label="VNet"><select value={vnet||''} onChange={e=>choose(e.target.value)}>
        {q.data?.map(n=><option key={n.vnet} value={n.vnet}>{join(n.vnet,n.zone)}</option>)}
      </select></Field>
    </>}
    {(!sub||vnet)&&<Records key={path} title={labels[kind]} path={path} create="添加" params={kind==='ipams'?undefined:{pending:1}}
      row={(r,open)=><Row title={r.cidr||r[ids[kind]]} sub={join(r.type,r.zone,r.alias,r.gateway,r.state)} onClick={open}/>}
      details={(item,close,reload)=><NetworkForm {...{kind,path,item,close,reload}}/>}/>}
  </>
}

type Props={kind:string,path:string,item:Item,close:()=>void,reload:()=>void}
export function NetworkForm(props:Props){
  const {kind,item,path,close}=props
  const id=item[ids[kind]],target=id?path+'/'+enc(id):path
  const q=useQuery(id&&item.state!=='deleted'?target:'')
  if(id&&!q.data)return <Sheet title={id} onClose={close}>
    {item.state==='deleted'?<Pending item={item}/>:<State {...q} retry={q.reload}/>}
  </Sheet>
  return <NetworkEditor {...props} item={{...item,...q.data}} path={target}/>
}
function NetworkEditor({kind,path,item,close,reload}:Props){
  const key=ids[kind],id=item[key],title=labels[kind]
  const q=useQuery<Item[]>(kind==='vnets'?root+'/zones':'')
  const [ranges,set]=useState<Item[]>(()=>unpack(item['dhcp-range']))
  const optional=(key:string,label:string):Input=>({...text(key,label),clear:'delete'})
  const inputs:Input[]=kind==='vnets'?[{...text('zone','区域',undefined,true),suggestions:(q.data||[]).map(z=>z.zone)},
    optional('alias','别名'),{...optional('tag','网络标记'),kind:'number',min:1},
    choice('vlanaware','感知 VLAN',yesNo),choice('isolate-ports','端口隔离',yesNo)]:
    kind==='subnets'?[optional('gateway','网关'),choice('snat','SNAT',yesNo),optional('dnszoneprefix','DNS 区域前缀'),optional('dhcp-dns-server','DHCP DNS 服务器')]:
    [{...choice('type','类型',names(['pve','phpipam','netbox']),'pve'),required:true,when:()=>!id},
      ...[optional('url','URL'),optional('section','分区'),optional('fingerprint','证书指纹'),
        {key:'token',label:'令牌',kind:'password' as const}].map(f=>({...f,when:(v:Item)=>(item.type||v.type)!=='pve'}))]
  return <Editor title={id||'添加'+title} source={item} onClose={close} after={reload}
    fields={[...(!id?[text(key,kind==='subnets'?'子网 CIDR':'名称',kind==='subnets'?'10.0.0.0/24':undefined,true)]:[]),...inputs]}
    request={{path,method:id?'PUT':'POST',title:'保存'+title,params:{digest:item.digest}}}
    remove={id?{title:'删除 '+id,method:'DELETE',path}:undefined}
    transform={p=>{
      if(kind==='subnets'){
        if(!id)p.type='subnet'
        if(ranges.length)p['dhcp-range']=pack(ranges)
        else if(item['dhcp-range']?.length)p.delete=[p.delete,'dhcp-range'].filter(Boolean).join(',')
      }
      return p
    }}
    renderField={k=>k==='dhcp-dns-server'?<Rows title="DHCP 地址范围" rows={ranges} set={set}
      fields={[text('start-address','起始地址',undefined,true),text('end-address','结束地址',undefined,true)]}/>:null}>
    <Pending item={item}/>
    {id&&<Facts data={{类型:item.type,子网:item.cidr,区域:item.zone}}/>}
  </Editor>
}

export function Leases(){
  const q=useQuery<Item[]>(root+'/ipams/pve/status')
  const nets=useQuery<Item[]>(root+'/vnets',{running:1})
  const [selection,set]=useState<Item>(),[find,search]=useState('')
  const active=q.data||[]
  const networks=[...new Map([...(nets.data||[]),...active].map(n=>[n.vnet,n])).values()]
  const path=selection?root+'/vnets/'+enc(selection.vnet)+'/ips':''
  const id=selection?.ip
  return <Section title="内置 IPAM" action={<Button icon={RefreshCw} aria-label="刷新地址" onClick={q.reload}/>}>
    <input type="search" placeholder="搜索 VNet、VMID、MAC 或 IP" aria-label="搜索地址" value={find} onChange={e=>search(e.target.value)}/>
    <State {...q} retry={q.reload} empty={!networks.length}/>
    {networks.map(n=>{
      const entries=active.filter(r=>r.vnet===n.vnet&&JSON.stringify(r).toLowerCase().includes(find.toLowerCase()))
      if(find&&!entries.length)return null
      return <details className="infra-editor-section" key={n.vnet} open={!!find}>
        <summary>{join(n.zone,n.vnet,entries.length+' 个地址')}</summary>
        <Button onClick={()=>set({vnet:n.vnet,zone:n.zone})}>添加 DHCP 映射</Button>
        {[...new Set(entries.map(r=>r.subnet))].map(sub=><Section title={sub} key={sub}>
          <Group>{entries.filter(r=>r.subnet===sub).map((r,i)=><Row key={i} title={join(r.ip,flag(r.gateway)?'网关':r.vmid)}
            sub={r.mac} onClick={flag(r.gateway)?undefined:()=>set(r)}/>)}</Group>
        </Section>)}
      </details>
    })}
    {selection&&<Editor title={id?'修改 DHCP 映射':'添加 DHCP 映射'} source={selection} onClose={()=>set(undefined)} after={q.reload}
      fields={[...id?[]:[text('mac','MAC 地址',undefined,true)],text('ip','IP 地址',undefined,true)]}
      request={{path,method:id?'PUT':'POST',title:'保存 DHCP 映射',params:{zone:selection.zone,...id&&{mac:selection.mac,vmid:selection.vmid||undefined}}}}
      remove={id?{path,title:'删除地址 '+id,method:'DELETE',params:{ip:id,mac:selection.mac,zone:selection.zone}}:undefined}>
      <Facts data={{区域:selection.zone,VNet:selection.vnet,VMID:selection.vmid,MAC:selection.mac}}/>
    </Editor>}
  </Section>
}

export function Bridges({kind}:{kind:string}){
  const {resources,open}=useApp()
  const nodes=resources.filter(r=>r.type==='node'&&r.status==='online')
  const [selected,choose]=useState(''),[scope,change]=useState('')
  const node=selected||nodes[0]?.node,mac=kind==='mac'
  const q=useQuery<Item[]>(root+(mac?'/vnets':'/zones'),{running:1})
  const ids=(q.data||[]).filter(r=>kind!=='ip'||r.type==='evpn').map(r=>mac?r.vnet:r.zone)
  const value=scope||ids[0]
  const base='/nodes/'+enc(node)+'/sdn/'+(mac?'vnets':'zones')+'/'+enc(value)
  const path=base+'/'+(kind==='bridges'?'bridges':kind+'-vrf')
  const data=useQuery<Item[]>(value&&node?path:'')
  return <>
    <div className="infra-grid">
      <Field label="节点"><select value={node||''} onChange={e=>choose(e.target.value)}>{nodes.map(n=><option key={n.node}>{n.node}</option>)}</select></Field>
      <Field label={mac?'VNet':'区域'}><select value={value||''} onChange={e=>change(e.target.value)}>{ids.map(n=><option key={n}>{n}</option>)}</select></Field>
    </div>
    <State {...q} retry={q.reload} empty={!ids.length}/>
    {value&&<Section title={value} action={<Button icon={RefreshCw} aria-label="刷新" onClick={data.reload}/>}>
      <State {...data} retry={data.reload} empty={!data.data?.length}/>
      {kind==='bridges'?data.data?.map(b=><details key={b.name} className="infra-editor-section" open>
        <summary>{join(b.name,b.ports?.length+' 个端口',flag(b.vlan_filtering)?'VLAN 过滤':'')}</summary>
        <Group>{b.ports?.map((p:Item)=>{
          const guest=p.vmid?resources.find(r=>r.vmid===Number(p.vmid)):undefined
          return <Row key={p.name} title={join(p.name,guest&&label(guest),p.index)} sub={join(p.vmid,p.primary_vlan?'PVID '+p.primary_vlan:'',stringValue(p.vlans))}
            onClick={guest?()=>open({kind:'guest',resource:guest}):undefined}/>
        })}</Group>
      </details>):<Group>{data.data?.map((r,i)=><Row key={i} title={join(r.ip,r.mac)} sub={join(r.protocol,r.metric,r.nexthop||r.nexthops?.join('、'))}/>)}</Group>}
    </Section>}
  </>
}
