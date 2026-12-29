import {useId,useState} from 'react'
import {FileDiff,Network,Plus,RefreshCw} from 'lucide-react'
import {api,enc,useApp,useQuery} from '../core'
import {Button,Facts,Field,Group,Row,Section,Sheet,State,Status} from '../ui'
import {flag,join,names,yesNo,type Item} from './shared'
import {networkDiff} from './nodeOps'

type NetworkReply={data:Item[],changes?:string}
const preview={__includeChanges:1}
const alternate=(n:Item)=>Array.isArray(n.altnames)?n.altnames.join('、'):n.altnames
const netTypes:Record<string,string>={bridge:'Linux Bridge',bond:'Linux Bond',vlan:'Linux VLAN',OVSBridge:'OVS 网桥',OVSBond:'OVS 绑定',OVSIntPort:'OVS 内部端口'}
import {networkParams,networkSource,suggestIface,validateIface,validVids,vlanInfo,validIp,validAddress} from './nodeConfig'
import {stringValue} from './params'

export function NetworkList({base,node}:{base:string,node:string}){
  const path=base+'/network'
  const q=useQuery<NetworkReply|Item[]>(path,preview)
  const interfaces=Array.isArray(q.data)?q.data:q.data?.data
  const changes=Array.isArray(q.data)?undefined:q.data?.changes
  const [edit,select]=useState<Item>()
  const [view,show]=useState(false)
  const [compare,table]=useState(false)
  return <>
    {changes?.trim()&&<Group><Row icon={FileDiff} title="待应用的网络更改" sub={node+' · 预览、撤销或应用全部配置'}
      end={<Status value="pending"/>} onClick={()=>show(true)}/></Group>}
    <Section title="网络接口" action={<div className="actions">
      <Button variant="plain" onClick={()=>table(!compare)}>{compare?"列表":"比较"}</Button>
      <Button icon={Plus} variant="plain" onClick={()=>select({})}>创建</Button>
      <Button icon={RefreshCw} variant="plain" aria-label="刷新接口与更改" onClick={q.reload}/>
    </div>}>
      <State loading={!q.data&&q.loading} empty={!interfaces?.length} error={q.error} retry={q.reload}/>
      {compare&&interfaces?<Compare items={interfaces} select={select}/>:!!interfaces?.length&&<Group>{interfaces.map(n=><Row key={n.iface} icon={Network} title={n.iface}
        sub={join(alternate(n),n.type,n.cidr??n.address,n.cidr6??n.address6,n.bridge_ports,n.slaves)}
        end={<Status value={flag(n.active)?'active':'inactive'}/>} onClick={()=>select(n)}/>)}</Group>}
    </Section>
    {edit&&<LoadNetwork items={interfaces??[]} n={edit} node={node} path={path} close={()=>select(undefined)} reload={q.reload}/>}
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

const columns:Record<string,string>={iface:'接口',type:'类型',active:'状态',autostart:'开机启动',cidr:'IPv4',gateway:'网关',cidr6:'IPv6',gateway6:'IPv6 网关',
  ports:'端口',mtu:'MTU',comments:'备注',vrf:'VRF','vlan-id':'VLAN','bridge_vids':'桥 VLAN','vlan-raw-device':'父接口',altnames:'别名'}
function Compare({items,select}:{items:Item[],select:(i:Item)=>void}){
  const [cols,set]=useState(Object.keys(columns).slice(0,11))
  const [sort,order]=useState('iface'),[desc,reverse]=useState(false)
  const value=(n:Item,k:string)=>k==='ports'?join(n.bridge_ports,n.slaves,n.ovs_ports,n.ovs_bonds):
    k==='active'||k==='autostart'?flag(n[k])?'是':'否':String(n[k]??'')
  const list=[...items].sort((a,b)=>value(a,sort).localeCompare(value(b,sort),'zh',{numeric:true})*(desc?-1:1))
  return <div className="stack">
    <details><summary>显示列</summary><div className="actions infra-actions">
      {Object.entries(columns).slice(1).map(([k,v])=><label key={k} className="actions">
        <input type="checkbox" checked={cols.includes(k)} onChange={e=>set(e.target.checked?[...cols,k]:cols.filter(c=>c!==k))}/>{v}
      </label>)}
    </div></details>
    <div className="panel" style={{overflowX:'auto'}}><table style={{whiteSpace:'nowrap',textAlign:'left',borderSpacing:'12px'}}>
      <thead><tr>{cols.map(k=><th key={k}><Button variant="plain" onClick={()=>{reverse(sort===k&&!desc);order(k)}}>{columns[k]} {sort===k?desc?'↓':'↑':''}</Button></th>)}</tr></thead>
      <tbody>{list.map(n=><tr key={n.iface}>{cols.map(k=><td key={k}>{k==='iface'?<Button onClick={()=>select(n)}>{n.iface}</Button>:value(n,k)||'—'}</td>)}</tr>)}</tbody>
    </table></div>
  </div>
}

type Props={path:string,node:string,n:Item,items:Item[],close:()=>void,reload:()=>void}
function LoadNetwork(props:Props){
  const {demo}=useApp()
  const {n,path,close}=props
  const read=n.iface&&!demo
  const q=useQuery<Item>(read?path+'/'+enc(n.iface):'')
  if(read&&!q.data)return <Sheet title={n.iface} onClose={close}><State {...q} retry={q.reload}/></Sheet>
  return <NetworkEditor {...props} n={networkSource({...n,...q.data})}/>
}

function NetworkEditor({path,node,n,items,close,reload}:Props){
  const {run}=useApp()
  const zones=useQuery<Item[]>('/cluster/sdn/zones',{running:1})
  const vrfs=(zones.data??[]).filter(z=>z.type==='simple'&&flag(z['dedicated-vrf'])&&(!z.nodes||String(z.nodes).split(',').includes(node))).map(z=>z.vrf||'vrf_'+z.zone)
  const id=useId(),editing=!!n.iface
  const target=editing?path+'/'+enc(n.iface):path
  const used=items.map(i=>i.iface)
  const [error,fail]=useState('')
  const [v,set]=useState<Record<string,string>>(()=>editing?
    Object.fromEntries(Object.entries(n).map(([k,val])=>[k,stringValue(val)])):
    {type:'bridge',iface:suggestIface('bridge',used),autostart:'1'})
  const [explicit,override]=useState(false)
  const {type,iface}=v
  const vlan=vlanInfo(iface)
  const ovs=type.startsWith('OVS'),port=['OVSBond','OVSIntPort','OVSPort'].includes(type)
  const routes=!['OVSBond','OVSPort'].includes(type)
  const modes=type==='OVSBond'?['active-backup','balance-slb','lacp-balance-slb','lacp-balance-tcp']:
    ['balance-rr','active-backup','balance-xor','broadcast','802.3ad','balance-tlb','balance-alb']
  const hash=['balance-xor','802.3ad'].includes(v.bond_mode)
  function update(key:string,value:string){
    fail('')
    if(key==='type'){
      set({type:value,iface:suggestIface(value,used),autostart:'1',bond_mode:'active-backup'})
      override(false)
      return
    }
    const next={...v,[key]:value}
    if(key==='ip-forward')override(true)
    if(key==='vrf'&&!explicit&&n['ip-forward']==null)next['ip-forward']=value&&value!==n.vrf?'1':''
    if(key==='bridge_vlan_aware'&&value!=='1')next.bridge_vids=''
    if(key==='bond_mode'){
      if(value!=='active-backup')next['bond-primary']=''
      if(!['balance-xor','802.3ad'].includes(value))next.bond_xmit_hash_policy=''
    }
    set(next)
  }
  function field(k:string,label:string,options:{placeholder?:string,required?:boolean,choices?:Record<string,string>,list?:string[],lock?:string}={}){
    const {required,choices,placeholder,list,lock}=options
    const props={value:lock??v[k]??'',required,disabled:lock!=null,onChange:(e:React.ChangeEvent<HTMLInputElement|HTMLSelectElement>)=>update(k,e.target.value)}
    return <Field label={label+(required?' *':'')}>
      {choices?<select {...props}>
        {(!required||!props.value)&&<option value="">{required?'请选择':'默认'}</option>}
        {props.value&&!(props.value in choices)&&<option value={props.value}>{props.value}</option>}
        {Object.entries(choices).map(([key,val])=><option key={key} value={key}>{val}</option>)}
      </select>:<input {...props} placeholder={placeholder} list={list?id+k:undefined} autoCapitalize="none" spellCheck={false}/>}
      {list&&<datalist id={id+k}>{list.map(item=><option key={item} value={item}/>)}</datalist>}
    </Field>
  }
  const done=()=>{close();reload()}
  function save(){
    if(!editing&&(!validateIface(type,iface)||used.includes(iface)))return fail('接口名称无效或已被占用。请检查类型、前缀和长度。')
    const range=(s:string,min:number,max:number)=>/^\d+$/.test(s)&&+s>=min&&+s<=max
    const tag=type==='vlan'?vlan.tag||v['vlan-id']:v.ovs_tag
    if(tag&&!range(tag,1,4094))return fail('VLAN ID 应为 1–4094')
    if(v.bridge_vids&&!validVids(v.bridge_vids))return fail('网桥 VLAN 应为 2–4094 的编号或递增范围')
    if(v.mtu&&!range(v.mtu,1280,65520))return fail('MTU 应为 1280–65520')
    if(v['bond-primary']&&!(v.slaves||'').split(/[ ,;]+/).includes(v['bond-primary']))return fail('首选接口必须是绑定的成员端口')
    for(const version of [4,6] as const){
      const suffix=version===4?'':'6'
      const address=v['cidr'+suffix],gateway=v['gateway'+suffix]
      if(address&&!validAddress(address,version))return fail('请检查 IPv'+version+' 地址与前缀长度')
      if(gateway&&!validIp(gateway,version))return fail('请检查 IPv'+version+' 网关')
    }
    const auto=editing&&[n.method,n.method6].some(method=>method==='dhcp'||method==='auto')
    const keys=['comments','mtu']
    if(!port)keys.push('autostart')
    if(type==='bridge')keys.push('bridge_ports','bridge_vlan_aware','bridge_vids')
    if(type==='bond')keys.push('slaves','bond_mode','bond-primary','bond_xmit_hash_policy')
    if(type==='vlan'){
      if(!vlan.device)keys.push('vlan-raw-device')
      if(!vlan.tag)keys.push('vlan-id')
    }
    if(ovs)keys.push('ovs_options')
    if(type==='OVSBridge')keys.push('ovs_ports')
    if(port)keys.push('ovs_tag',...editing?[]:['ovs_bridge'])
    if(type==='OVSBond')keys.push('ovs_bonds','bond_mode')
    else keys.push('cidr','cidr6','gateway','gateway6')
    if(routes)keys.push('vrf','ip-forward')
    const params=networkParams(n,v,keys)
    void run({path:target,title:'保存网络配置',params,method:editing?'PUT':'POST',danger:auto,detail:join(node,iface,auto?'保存可能覆盖原自动地址配置，请核对地址与网关。':'','应用配置后生效'),after:done})
  }
  return <Sheet title={n.iface||'创建网络接口'} onClose={close} footer={<>
    {editing&&<Button variant="danger" onClick={()=>void run({title:'移除接口 '+iface,path:target,method:'DELETE',danger:true,verify:iface,
      detail:'应用配置后，依赖此接口的设备可能断网。',after:done})}>移除</Button>}
    <Button variant="primary" type="submit" form={id}>保存</Button>
  </>}>
    <form className="stack" id={id} onSubmit={e=>{e.preventDefault();save()}}>
      {editing?<Facts data={{类型:type,替代名称:alternate(n),状态:flag(n.active)?'已激活':'未激活'}}/>:<>
        {field('type','类型',{choices:netTypes,required:true})}
        {field('iface','接口名',{required:true,placeholder:suggestIface(type,used)})}
      </>}
      {!port&&field('autostart','开机启动',{choices:yesNo})}
      {type==='bridge'&&<>
        {field('bridge_ports','桥接端口',{placeholder:'eno1 eno2',list:used})}
        {field('bridge_vlan_aware','VLAN 感知',{choices:yesNo})}
        {flag(v.bridge_vlan_aware)&&field('bridge_vids','允许的 VLAN',{placeholder:'2 4 100-200'})}
      </>}
      {type==='vlan'&&<>
        {field('vlan-raw-device','父接口',{required:true,lock:vlan.device,list:used})}
        {field('vlan-id','VLAN ID',{required:true,lock:vlan.tag,placeholder:'1–4094'})}
      </>}
      {type==='OVSBridge'&&field('ovs_ports','OVS 端口',{placeholder:'eno1 eno2',list:used})}
      {port&&<>
        {field('ovs_bridge','所属网桥',{choices:names(items.filter(i=>i.type==='OVSBridge').map(i=>i.iface)),required:true,lock:editing?n.ovs_bridge:undefined})}
        {field('ovs_tag','VLAN 标签',{placeholder:'1–4094'})}
      </>}
      {(type==='bond'||type==='OVSBond')&&<>
        {field(type==='bond'?'slaves':'ovs_bonds','成员端口',{required:true,placeholder:'eno1 eno2',list:used})}
        {field('bond_mode','绑定模式',{choices:names(modes),required:true})}
        {type==='bond'&&hash&&field('bond_xmit_hash_policy','散列策略',{choices:names(['layer2','layer2+3','layer3+4'])})}
        {type==='bond'&&v.bond_mode==='active-backup'&&field('bond-primary','首选接口',{list:(v.slaves||'').split(/[ ,;]+/).filter(Boolean)})}
      </>}
      {ovs&&field('ovs_options','OVS 选项')}
      {type!=='OVSBond'&&<details className="infra-editor-section" open><summary>地址和网关</summary><div className="stack">
        {field('cidr','IPv4 / CIDR',{placeholder:'192.168.1.2/24'})}
        {field('gateway','IPv4 网关')}
        {field('cidr6','IPv6 / CIDR',{placeholder:'2001:db8::2/64'})}
        {field('gateway6','IPv6 网关')}
      </div></details>}
      <details className="infra-editor-section"><summary>高级配置</summary><div className="stack">
        {field('mtu','MTU',{placeholder:'1500'})}
        {routes&&<>
          {(!flag(n['vrf-readonly'])||n.vrf)&&field('vrf','VRF',{list:vrfs,placeholder:'选择或输入 VRF 名称'})}
          {v.vrf&&v.vrf!==n.vrf&&(v.gateway||v.gateway6)&&<small className="danger-text">请确认现有网关在新 VRF 中可达。</small>}
          {field('ip-forward','IPv4 转发',{choices:{1:'启用',0:'禁用'}})}
        </>}
      </div></details>
      {field('comments','备注')}
      {error&&<span role="alert" className="danger-text">{error}</span>}
    </form>
  </Sheet>
}
