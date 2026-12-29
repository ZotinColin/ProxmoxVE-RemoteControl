import {useState} from 'react'
import {FileDiff,Network,Plus,RefreshCw} from 'lucide-react'
import {api,enc,useApp,useQuery} from '../core'
import {Button,Facts,Group,Row,Section,Sheet,State,Status} from '../ui'
import {choice,Editor,flag,join,names,text,yesNo,type Input,type Item} from './shared'
import {networkDiff} from './nodeOps'

type NetworkReply={data:Item[],changes?:string}
const preview={__includeChanges:1}
const alternate=(n:Item)=>Array.isArray(n.altnames)?n.altnames.join('、'):n.altnames
const netTypes={bridge:'Linux Bridge',bond:'Linux Bond',vlan:'Linux VLAN'}

export function NetworkList({base,node}:{base:string,node:string}){
  const path=base+'/network'
  const q=useQuery<NetworkReply|Item[]>(path,preview)
  const interfaces=Array.isArray(q.data)?q.data:q.data?.data
  const changes=Array.isArray(q.data)?undefined:q.data?.changes
  const [edit,select]=useState<Item>()
  const [view,show]=useState(false)
  return <>
    {changes?.trim()&&<Group><Row icon={FileDiff} title="待应用的网络更改" sub={node+' · 预览、撤销或应用全部配置'}
      end={<Status value="pending"/>} onClick={()=>show(true)}/></Group>}
    <Section title="网络接口" action={<div className="actions">
      <Button icon={Plus} variant="plain" onClick={()=>select({})}>创建</Button>
      <Button icon={RefreshCw} variant="plain" aria-label="刷新接口与更改" onClick={q.reload}/>
    </div>}>
      <State loading={!q.data&&q.loading} empty={!interfaces?.length} error={q.error} retry={q.reload}/>
      {!!interfaces?.length&&<Group>{interfaces.map(n=><Row key={n.iface} icon={Network} title={n.iface}
        sub={join(alternate(n),n.type,n.cidr??n.address,n.cidr6??n.address6,n.bridge_ports,n.slaves)}
        end={<Status value={flag(n.active)?'active':'inactive'}/>} onClick={()=>select(n)}/>)}</Group>}
    </Section>
    {edit&&<NetworkEditor n={edit} node={node} path={path} close={()=>select(undefined)} reload={q.reload}/>}
    {view&&changes?.trim()&&<NetworkPreview path={path} node={node} changes={changes} reload={q.reload} close={()=>show(false)}/>}
  </>
}

function NetworkPreview({path,node,changes,close,reload}:{
  path:string,node:string,changes:string,close:()=>void,reload:()=>void
}){
  const {run}=useApp()
  const lines=networkDiff(changes)
  const additions=lines.filter(v=>v.change==='add').length
  const removals=lines.filter(v=>v.change==='remove').length
  function finish(){close();reload()}
  function confirm(apply:boolean){
    void run({title:apply?'应用全部网络配置':'撤销全部网络更改',path,method:apply?'PUT':'DELETE',
      danger:true,verify:apply?node:undefined,after:finish,
      detail:node+' · '+(apply?'管理连接和虚拟机网络可能中断，请先确认备用连接。':'所有尚未生效的网络修改都会被丢弃，包括其他管理员的修改。'),
      preflight:async()=>{
        const latest=await api<NetworkReply>(path,'GET',preview)
        if(latest.changes!==changes){
          finish()
          throw new Error('待应用配置已变化，请返回网络页重新预览。')
        }
      }
    })
  }
  return <Sheet title="核对网络更改" onClose={close} footer={<>
    <Button variant="danger" onClick={()=>confirm(false)}>撤销全部</Button>
    <Button variant="primary" onClick={()=>confirm(true)}>应用全部</Button>
  </>}>
    <div className="stack">
      <div className="between"><strong>{node}</strong><small>新增 {additions} 行 · 删除 {removals} 行</small></div>
      <pre className="infra-log panel pad">{lines.map(({line,change},i)=>
        <span key={i} style={{color:change==='add'?'var(--good)':change==='remove'?'var(--danger)':undefined}}>{line}{'\n'}</span>)}</pre>
    </div>
  </Sheet>
}

function NetworkEditor({path,node,n,close,reload}:{path:string,node:string,n:Item,close:()=>void,reload:()=>void}){
  const edit=!!n.iface
  const target=edit?path+'/'+enc(n.iface):path
  const fields:Input[]=[
    ...edit?[]:[text('iface','接口名','vmbr1',true),{...choice('type','类型',netTypes,'bridge'),required:true}],
    choice('autostart','开机启动',yesNo,'1'),
    {...text('bridge_ports','桥接端口','enp1s0 enp2s0'),when:v=>v.type==='bridge',clear:'delete'},
    {...choice('bridge_vlan_aware','VLAN 感知',yesNo),when:v=>v.type==='bridge'},
    {...text('slaves','成员端口','enp1s0 enp2s0',true),when:v=>v.type==='bond'},
    {...choice('bond_mode','绑定模式',names(['balance-rr','active-backup','balance-xor','broadcast','802.3ad','balance-tlb','balance-alb']),'active-backup'),when:v=>v.type==='bond'},
    {...text('vlan-raw-device','父接口','enp1s0',true),when:v=>v.type==='vlan'},
    {...text('vlan-id','VLAN ID','10',true),when:v=>v.type==='vlan',kind:'number',min:1},
    {...text('cidr','IPv4 / CIDR','192.168.1.2/24'),clear:'delete'},
    {...text('gateway','IPv4 网关'),clear:'delete'},
    {...text('cidr6','IPv6 / CIDR','2001:db8::2/64'),clear:'delete'},
    {...text('gateway6','IPv6 网关'),clear:'delete'},
    {...text('mtu','MTU','1500'),kind:'number',clear:'delete'},
    {...text('comments','备注'),clear:'delete'}]
  // The device type is immutable, but the API requires it even for updates.
  if(edit) fields.unshift({...text('type','类型'),when:()=>false})
  return <Editor title={n.iface||'创建网络接口'} onClose={close} after={reload} source={n} fields={fields}
    request={{title:'保存网络配置',path:target,method:edit?'PUT':'POST',params:edit?{type:n.type}:undefined,detail:node+' · 应用配置后生效'}}
    remove={edit&&['bridge','bond','vlan'].includes(n.type)?{title:'移除接口 '+n.iface,path:target,method:'DELETE',detail:'应用配置后，依赖此接口的设备可能断网。'}:undefined}>
    {edit&&<Facts data={{类型:n.type,替代名称:alternate(n),配置地址:n.cidr??n.address,IPv6:n.cidr6??n.address6,状态:flag(n.active)?'已激活':'未激活'}}/>}
  </Editor>
}
