import {useState} from 'react'
import {bytes,enc,timestamp,useApp,useQuery,type Params} from '../core'
import {Button,Facts,Field,Group,Row,Section,Sheet,State} from '../ui'
import {choice,Editor,join,names,Records,Selector,text,yesNo,type Input,type Item} from './shared'
import {Rows,unpack,pack} from './Rows'
import {Pending} from './SDN'
import {asArray} from './property'

const path='/cluster/sdn/fabrics'
const protocols:Item={openfabric:'OpenFabric',ospf:'OSPF',bgp:'BGP',wireguard:'WireGuard'}
const num=(key:string,label:string,min:number,max:number):Input=>({key,label,kind:'number',min,max,clear:'delete'})
const finish=(p:Params,remove:string[])=>({...p,delete:remove.length?[...new Set(remove)]:undefined})
const dropped=(p:Params)=>String(p.delete||'').split(',').filter(Boolean)
const list=(rows:Item[]|undefined,k:string)=>rows?.filter(r=>r.state!=='deleted').map(r=>r[k])||[]
type Props={item:Item,close:()=>void,reload:()=>void}

export function Fabrics(){
  return <Records path={path+'/fabric'} params={{pending:1}} title="Fabric" create="创建"
    row={(f,select)=><Row title={join(f.id,protocols[f.protocol])} sub={join(f.ip_prefix,f.ip6_prefix,f.zone,f.state)} onClick={select}/>}
    details={(item,close,reload)=>item.id?<FabricDetail {...{item,close,reload}}/>:<FabricEditor {...{item,close,reload}}/>}/>
}
function FabricDetail({item,close,reload}:Props){
  const [edit,show]=useState(false),[chosen,pick]=useState<Item>()
  const id=enc(item.id)
  const q=useQuery(item.state==='deleted'?'':path+'/fabric/'+id)
  const members=useQuery<Item[]>(item.state==='deleted'?'':path+'/node/'+id,{pending:1})
  const update=()=>{members.reload();q.reload();reload()}
  const current=q.data||item
  return <Sheet title={join(item.id,protocols[item.protocol])} onClose={close}>
    <div className="stack">
      <Pending item={item}/>
      <State {...q} retry={q.reload}/>
      {item.state!=='deleted'&&<>
        <Facts data={{IPv4:current.ip_prefix,IPv6:current.ip6_prefix,区域:current.zone,路由过滤:current.route_filter,区域号:current.area,保活间隔:current.persistent_keepalive}}/>
        <Button disabled={!q.data} onClick={()=>show(true)}>编辑 Fabric</Button>
        <Section title="节点与接口" action={<Button disabled={!q.data} onClick={()=>pick({})}>添加</Button>}>
          <State {...members} empty={!members.data?.length} retry={members.reload}/>
          <Group>{members.data?.map(n=><Row key={n.node_id} title={join(n.node_id,n.role==='external'?'外部对端':'')}
            sub={join(n.ip,n.ip6,n.endpoint,...unpack(n.interfaces).map(i=>i.name),n.state)} onClick={()=>pick(n)}/>)}</Group>
        </Section>
      </>}
      {edit&&<FabricEditor item={current} close={()=>show(false)} reload={update} deleted={close}/>}
      {chosen&&<FabricNode fabric={current} members={members.data||[]} row={chosen} close={()=>pick(undefined)} reload={update}/>}
    </div>
  </Sheet>
}

function FabricEditor({item,close,reload,deleted}:Props&{deleted?:()=>void}){
  const [protocol,choose]=useState(item.protocol||'openfabric')
  const existing=!!item.id
  const target=path+'/fabric'+(existing?'/'+enc(item.id):'')
  const ospf=protocol==='ospf',bgp=protocol==='bgp',wire=protocol==='wireguard',open=protocol==='openfabric'
  const [redist,set]=useState<Item[]>(()=>unpack(item.redistribute))
  const filters=useQuery<Item[]>(wire?'':'/cluster/sdn/prefix-lists')
  const maps=useQuery<Item[]>(bgp||ospf?'/cluster/sdn/route-maps':'')
  const zones=useQuery<Item[]>(!existing&&(bgp||ospf)?'/cluster/sdn/zones':'')
  const policies=list(maps.data,'id')
  const fields:Input[]=[
    {...text('id','名称',undefined,true),when:()=>!existing},
    {...text('zone','VRF 区域'),when:()=>!existing&&(bgp||ospf),suggestions:list(zones.data,'zone')},
    {...text('ip_prefix','IPv4 前缀','10.0.0.0/24',ospf),when:()=>!wire,clear:'delete'},
    {...text('ip6_prefix','IPv6 前缀','fd00::/64'),when:()=>open||bgp,clear:'delete'},
    {...num('hello_interval','Hello 间隔（秒）',1,600),when:()=>open},
    {...num('csnp_interval','CSNP 间隔（秒）',1,600),when:()=>open},
    {...text('area','OSPF 区域号','0',true),when:()=>ospf},
    {...choice('bfd','BFD',yesNo),when:()=>bgp},
    {...num('persistent_keepalive','持续保活间隔（秒）',1,65535),when:()=>wire},
    {...text('route_filter','前缀过滤'),section:'路由策略',when:()=>!wire,suggestions:list(filters.data,'id'),clear:'delete'},
    {...text('route_map_in','入站路由映射'),suggestions:policies,when:()=>bgp,clear:'delete'},
    {...text('route_map_out','出站路由映射'),suggestions:policies,when:()=>bgp,clear:'delete'}]
  return <Editor key={protocol} title={item.id||'创建 Fabric'} source={item} fields={fields} onClose={close} after={reload}
    validate={v=>{
      if(!existing&&v.id.length>8)return 'Fabric 名称不超过 8 个字符'
      if(!wire&&!v.ip_prefix&&!v.ip6_prefix)return '请至少设置一种地址前缀'
      if(new Set(redist.map(r=>r.source)).size!==redist.length)return '同一协议来源只能配置一次'
    }}
    transform={p=>{
      const remove=dropped(p)
      if(bgp||ospf){
        if(redist.length)p.redistribute=pack(redist)
        else if(item.redistribute?.length)remove.push('redistribute')
      }
      return finish(p,remove)
    }}
    renderField={k=>k==='route_filter'&&(bgp||ospf)?<Rows title="路由重分发" rows={redist} set={set} fields={[
      {...choice('source','来源',names([bgp?'ospf':'bgp','connected','kernel','static'])),required:true},
      {...text('route-map','路由映射'),suggestions:policies}]}/>:null}
    request={{title:'保存 '+protocols[protocol]+' Fabric',path:target,method:existing?'PUT':'POST',params:{protocol,digest:item.digest}}}
    remove={existing?{title:'删除 Fabric '+item.id,path:target,method:'DELETE',after:deleted}:undefined}>
    {!existing&&<Field label="协议"><select value={protocol} onChange={e=>{set([]);choose(e.target.value)}}>
      {Object.entries(protocols).map(([k,v])=><option value={k} key={k}>{v}</option>)}</select></Field>}
  </Editor>
}
type NodeProps={fabric:Item,row:Item,members:Item[],close:()=>void,reload:()=>void}
function FabricNode(props:NodeProps){
  const {row,fabric,close}=props
  const [tab,show]=useState('edit')
  const target=path+'/node/'+enc(fabric.id)+(row.node_id?'/'+enc(row.node_id):'')
  const q=useQuery(row.node_id&&row.state!=='deleted'?target:'')
  if(row.state==='deleted'||row.node_id&&!q.data)return <Sheet title={row.node_id} onClose={close}>
    <Pending item={row}/><State {...q} retry={q.reload}/></Sheet>
  const current=q.data||row
  if(tab==='live')return <Live fabric={fabric} node={row.node_id} close={()=>show('edit')}/>
  return <NodeForm {...props} target={target} row={current} monitor={()=>show('live')}/>
}
function NodeForm({fabric,row,members,target,monitor,close,reload}:NodeProps&{target:string,monitor:()=>void}){
  const {resources}=useApp()
  const protocol=fabric.protocol,wire=protocol==='wireguard',ospf=protocol==='ospf',bgp=protocol==='bgp',open=protocol==='openfabric'
  const available=resources.filter(r=>r.type==='node'&&!members.some(m=>m.node_id===r.node&&m.state!=='deleted')).map(n=>n.node)
  const [node,select]=useState(row.node_id||available[0]||'')
  const [role,change]=useState(row.role||'internal')
  const external=wire&&role==='external',existing=!!row.node_id
  const [ifaces,set]=useState<Item[]>(()=>unpack(row.interfaces))
  const [peers,pick]=useState<Item[]>(()=>unpack(row.peers))
  const q=useQuery<Item[]>(!external&&node?'/nodes/'+enc(node)+'/network':'')
  const addresses=(q.data||[]).map(n=>n.address).filter(Boolean)
  const peerNodes=members.filter(m=>m.node_id!==node&&m.state!=='deleted')
  const ifaceFields:Input[]=[{...text('name','接口名',wire?'wg0':'eno1',true),suggestions:wire?undefined:list(q.data,'iface')}]
  if(wire)ifaceFields.push({...num('listen_port','监听端口',1,65535),required:true},num('mtu','MTU',1280,65535))
  if(!bgp)ifaceFields.push(text('ip','IPv4 CIDR','198.51.100.1/24'))
  if(open||wire)ifaceFields.push(text('ip6','IPv6 CIDR','2001:db8::1/64'))
  if(open)ifaceFields.push(num('hello_multiplier','Hello 倍数',2,100))
  if(ospf)ifaceFields.push(choice('network_type','网络类型',names(['broadcast','non-broadcast','point-to-multipoint','point-to-point'])))
  const peerFields:Input[]=[
    {...choice('iface','本地接口',names(list(ifaces,'name').filter(Boolean))),required:true},
    {...choice('node','对端',Object.fromEntries(peerNodes.map(m=>[m.node_id,join(m.node_id,m.endpoint)]))),required:true},
    {...text('node_iface','对端接口',undefined,true),when:v=>peerNodes.some(p=>p.node_id===v.node&&p.role==='internal'),
      suggestions:v=>list(unpack(peerNodes.find(p=>p.node_id===v.node)?.interfaces),'name')},
    choice('skip_route_generation','跳过路由生成',yesNo)]
  const fields:Input[]=[
    {...text('node_id','外部对端名称',undefined,true),when:()=>external&&!existing},
    {...text('ip','节点 IPv4'),when:()=>!wire&&!!fabric.ip_prefix,clear:'delete'},
    {...text('ip6','节点 IPv6'),when:()=>!wire&&!ospf&&!!fabric.ip6_prefix,clear:'delete'},
    {...num('asn','自治系统号 ASN',1,4294967295),when:()=>bgp,required:true},
    {...text('public_key','WireGuard 公钥',undefined,true),when:()=>external},
    {...text('endpoint','端点',external?'host:port':'本机对端可达地址',external),when:()=>wire,suggestions:addresses,clear:'delete'},
    {...text('allowed_ips','允许的地址段','多个 CIDR 用逗号分隔'),when:()=>wire,clear:'delete'}]
  function transform(p:Params,v:Item){
    const remove=dropped(p)
    if(!external&&!existing)p.node_id=node
    if(wire)p.role=role
    if(bgp)p.role='internal'
    if(wire&&p.allowed_ips)p.allowed_ips=v.allowed_ips.split(/[,\s]+/).filter(Boolean)
    if(!external){
      if(ifaces.length)p.interfaces=pack(ifaces.map(({public_key,id,...i})=>i))
      else if(row.interfaces?.length)remove.push('interfaces')
      if(wire&&peers.length)p.peers=pack(peers.map(peer=>{
        const type=peerNodes.find(p=>p.node_id===peer.node)?.role||peer.type
        return {...peer,type,node_iface:type==='internal'?peer.node_iface:undefined}
      }))
      else if(row.peers?.length)remove.push('peers')
    }
    return finish(p,remove)
  }
  return <Editor title={row.node_id||'添加 Fabric 节点'} key={role} fields={fields} source={row}
    onClose={close} after={reload} transform={transform} validate={v=>{
      if(external&&!/^[A-Za-z0-9+/]{43}=$/.test(v.public_key))return '请输入有效的 WireGuard 公钥'
      if(!external&&!node)return '请选择节点'
      if(!external&&new Set(ifaces.map(i=>i.name)).size!==ifaces.length)return '重复的接口名'
      if(wire&&!external&&peers.some(p=>!ifaces.some(i=>i.name===p.iface)))return '请检查对端绑定的本地接口'
    }}
    request={{title:'保存 Fabric 节点',path:target,method:existing?'PUT':'POST',params:{protocol,digest:row.digest},detail:wire?'移除接口会丢弃生成的私钥。':undefined}}
    remove={existing?{title:'移除节点 '+node,path:target,method:'DELETE'}:undefined}>
    {wire&&!existing&&<Selector labels={{internal:'集群节点',external:'外部对端'}} value={role} onChange={change}/>}
    {!external&&<>{existing?<Button onClick={monitor}>查看运行状态</Button>:<Field label="节点">
      <select required value={node} onChange={e=>{select(e.target.value);set([]);pick([])}}>{available.map(n=><option key={n}>{n}</option>)}</select></Field>}
      <State {...q} retry={q.reload}/>
      <Rows fields={ifaceFields} rows={ifaces} set={set} title="接口" defaults={wire?{name:'wg'+ifaces.length,listen_port:51820+ifaces.length}:{}}/>
      {wire&&<Rows fields={peerFields} rows={peers} set={pick} title="对端关联" hint="请先保存两端节点和接口，再建立关联。"/>}
    </>}
  </Editor>
}
function Live({fabric,node,close}:{fabric:Item,node:string,close:()=>void}){
  const [tab,show]=useState('interfaces')
  const path='/nodes/'+enc(node)+'/sdn/fabrics/'+enc(fabric.id)+'/'+tab
  const q=useQuery<Item[]>(path,undefined,10000)
  const labels:Item={interfaces:'接口',neighbors:'邻居'}
  if(fabric.protocol!=='wireguard')labels.routes='路由'
  return <Sheet title={join(fabric.id,node)} onClose={close}>
    <div className="stack">
      <Selector labels={labels} value={tab} onChange={show}/>
      <State {...q} retry={q.reload} empty={!q.data?.length}/>
      <Group>{q.data?.map((item,i)=><details key={i} className="infra-editor-section pad">
        <summary>{join(item.name,item.interface,item.neighbor,item.route,item.state,item.status)}</summary>
        <Facts data={{接口类型:item.type,下一跳:asArray(item.via).join('、'),运行时间:item.uptime,端口:item['listen-port'],公钥:item['public-key'],
          最近握手:timestamp(item['latest-handshake']),接收:bytes(item['bytes-rx']),发送:bytes(item['bytes-tx']),允许地址:item['allowed-ips'],持续保活:item['persistent-keepalive']}}/>
      </details>)}</Group>
    </div>
  </Sheet>
}
