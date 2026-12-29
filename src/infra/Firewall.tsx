import {useState} from 'react'
import {ArrowDownLeft,ArrowUpRight,ListFilter,Shield,ShieldCheck} from 'lucide-react'
import {enc,resourcePath,useApp,useQuery,type Resource} from '../core'
import {Button,Facts,Field,Group,Row,Sheet,State,Status} from '../ui'
import {choice,Editor,enable,flag,join,Log,names,note,Records,Selector,text,yesNo,type Input,type Item} from './shared'

const integer=(key:string,label:string,min=1):Input=>({key,label,min,kind:'number',clear:'delete'})
const policies={ACCEPT:'允许',DROP:'丢弃',REJECT:'拒绝'}
const logLevels=names(['nolog','emerg','alert','crit','err','warning','notice','info','debug'])
const directions:Record<string,string>={in:'入站',out:'出站',forward:'转发',group:'安全组'}
const risk='更改可能影响管理连接，请先确认放行规则。'

export function Firewall({resource:r}:{resource?:Resource}){
  const path=(r?resourcePath(r):'/cluster')+'/firewall'
  const options=useQuery(path+'/options')
  const [tab,set]=useState('rules')
  const [editing,edit]=useState(false)
  const node=r?.type==='node'
  const o=options.data
  const sections:Record<string,string>={rules:'规则'}
  if(!node)Object.assign(sections,{aliases:'别名',ipset:'IP 集合'})
  if(!r)Object.assign(sections,{groups:'安全组',vnets:'VNet'})
  else sections.log='日志'
  const fields:Input[]=[{...enable,initial:node?'1':'0'}]
  if(!node)fields.push(choice('policy_in','默认入站策略',policies,'DROP'),choice('policy_out','默认出站策略',policies,'ACCEPT'))
  if(r){
    fields.push(choice('log_level_in','入站日志',logLevels,'nolog'),choice('log_level_out','出站日志',logLevels,'nolog'),choice('ndp','邻居发现',yesNo,'1'))
    if(!node)fields.push(choice('dhcp','DHCP',yesNo),choice('macfilter','MAC 过滤',yesNo),choice('ipfilter','IP 过滤',yesNo),choice('radv','路由通告',yesNo))
    else fields.push({...choice('nftables','nftables 后端',yesNo),section:'后端与防护'},choice('protection_synflood','SYN 泛洪防护',yesNo),
      integer('protection_synflood_rate','SYN 速率'),integer('protection_synflood_burst','SYN 突发上限'),
      choice('tcpflags','检查 TCP 标记',yesNo),choice('nosmurfs','SMURFS 过滤',yesNo),
      {...integer('nf_conntrack_max','最大跟踪连接数'),section:'连接跟踪'},integer('nf_conntrack_tcp_timeout_established','TCP 已建立超时（秒）'),
      {...choice('log_level_forward','转发',logLevels),section:'防护日志'},choice('tcp_flags_log_level','TCP 标记',logLevels),choice('smurf_log_level','SMURFS',logLevels))
  }else fields.push(choice('ebtables','ebtables',yesNo),choice('policy_forward','默认转发策略',{ACCEPT:'允许',DROP:'丢弃'}))
  return <div className="stack">
    <State {...options} retry={options.reload}/>
    {o&&<Group><Row icon={ShieldCheck} title="防火墙选项" onClick={()=>edit(true)}
      sub={node?r.node:join('入站 '+(o.policy_in??'DROP'),'出站 '+(o.policy_out??'ACCEPT'))}
      end={<Status value={flag(o.enable??node)?'enabled':'disabled'}/>}/></Group>}
    {editing&&<Editor title="防火墙选项" fields={fields} source={o} onClose={()=>edit(false)} after={options.reload}
      request={{path:path+'/options',method:'PUT',title:'更新防火墙',detail:risk,danger:true,params:{digest:o.digest}}}/>}
    {!r&&o&&<LogRate options={o} reload={options.reload}/>}
    <Selector labels={sections} value={tab} onChange={set}/>
    {tab==='rules'&&<Rules path={path+'/rules'}/>}
    {tab==='aliases'&&<Aliases path={path+'/aliases'}/>}
    {(tab==='groups'||tab==='ipset')&&<Sets key={tab} path={path+'/'+tab} groups={tab==='groups'}/>}
    {tab==='vnets'&&<VNetFirewall/>}
    {tab==='log'&&<Log path={path+'/log'} ranged/>}
  </div>
}
function Rules({path}:{path:string}){
  return <Records title="防火墙规则" path={path} create="添加"
    row={(r,select)=><Row icon={r.type==='in'?ArrowDownLeft:r.type==='out'?ArrowUpRight:ListFilter}
      title={join('#'+r.pos,directions[r.type],r.action,r.proto,r.dport)}
      danger={!!r.errors} sub={join(r.errors&&'检查规则字段',r.comment,r.macro,r.source,r.dest&&'→ '+r.dest)} end={<Status value={flag(r.enable)?'enabled':'disabled'}/>} onClick={select}/>}
    details={(r,close,reload)=><Rule path={path} r={r} close={close} reload={reload}/>}/>
}
function Rule({path,r,close,reload}:{path:string,r:Item,close:()=>void,reload:()=>void}){
  const [copy,duplicate]=useState(false)
  const edit=r.pos!=null&&!copy
  const group=path.includes('/groups/')
  const vnet=path.includes('/vnets/')
  const guest=/\/(qemu|lxc)\//.test(path)
  const macros=useQuery<Item[]>('/cluster/firewall/macros')
  const refs=useQuery<Item[]>(guest?path.replace(/rules$/,'refs'):'/cluster/firewall/refs')
  const groups=useQuery<Item[]>(group?'':'/cluster/firewall/groups')
  const addresses=refs.data?.map(x=>x.ref)
  const protocol=(v:Item)=>v.type!=='group'&&!v.macro
  const icmp=(v:Item)=>['icmp','icmpv6','ipv6-icmp'].includes(v.proto)
  const target=edit?path+'/'+r.pos:path
  const [move,showMove]=useState(false)
  const regular=(v:Record<string,string>)=>v.type!=='group'
  const fields:Input[]=[
    {...enable,initial:'0'},
    {...choice('type','方向',vnet?{forward:'转发',group:'安全组'}:guest?{in:'入站',out:'出站',group:'安全组'}:group?{in:'入站',out:'出站',forward:'转发'}:directions,vnet?'forward':'in'),required:true},
    {...choice('action','动作',policies,'ACCEPT'),required:true,when:regular},
    {...text('group','安全组名称',undefined,true),suggestions:groups.data?.map(x=>x.group),when:v=>!regular(v),initial:r.type==='group'?r.action:''},
    text('iface','接口','net0'),
    {...text('source','源地址','10.0.0.0/8'),suggestions:addresses,when:regular},
    {...text('dest','目标地址'),suggestions:addresses,when:regular},
    {...choice('macro','服务宏',Object.fromEntries((macros.data||[]).map(m=>[m.macro,join(m.macro,m.descr)]))),when:regular},
    {...text('proto','协议','tcp'),suggestions:['tcp','udp','icmp','icmpv6','sctp','gre','esp','ah'],when:protocol},
    ...[text('sport','源端口'),text('dport','目标端口','80,443')].map(f=>({...f,when:(v:Item)=>protocol(v)&&!icmp(v)})),
    {...text('icmp-type','ICMP 类型'),when:v=>protocol(v)&&icmp(v),suggestions:v=>['echo-request','echo-reply','destination-unreachable','time-exceeded',
      ...(v.proto==='icmp'?['redirect','address-mask-request','timestamp-request']:['packet-too-big','router-solicitation','router-advertisement','neighbour-solicitation','neighbour-advertisement'])]},
    {...choice('log','日志级别',logLevels),when:regular},
    note
  ]
  if(move)return <Editor key="move" title="移动规则" fields={[{...text('moveto','新位置',undefined,true),kind:'number',min:0}]} onClose={()=>showMove(false)} after={()=>{close();reload()}}
    request={{title:'移动规则 #'+r.pos,path:target,method:'PUT',detail:risk,danger:true,params:{digest:r.digest}}}/>
  return <Editor key={String(copy)} title={copy?'复制规则':edit?'规则 #'+r.pos:'添加规则'} source={r.type==='group'?{...r,action:'ACCEPT'}:r} fields={fields.map(f=>({...f,clear:'delete'}))}
    onClose={close} after={reload}
    request={{title:'更新防火墙规则',path:target,method:edit?'PUT':'POST',params:{digest:r.digest},danger:true,detail:risk}}
    renderField={(key,v)=>key==='type'&&v.type==='forward'?<small>转发规则需要节点启用 nftables，仅支持允许或丢弃。</small>:null}
    validate={v=>v.type==='forward'&&v.action==='REJECT'?'转发规则不支持拒绝，请选择允许或丢弃。':undefined}
    transform={(p,v)=>{
      if(!edit){delete p.delete;p.enable=v.enable||'0'}
      else{
        const hidden=fields.filter(f=>f.when&&!f.when(v)&&r[f.key]!=null&&f.key!=='action').map(f=>f.key)
        if(hidden.length)p.delete=[p.delete,...hidden].filter(Boolean).join(',')
      }
      return v.type==='group'?{...p,action:v.group,group:undefined}:p
    }}
    remove={edit?{title:'删除规则 #'+r.pos,path:target,method:'DELETE',params:{digest:r.digest},detail:risk}:undefined}>
    {r.errors&&<Facts data={r.errors}/>}
    {edit&&<div className="actions"><Button onClick={()=>showMove(true)}>更改规则顺序</Button><Button onClick={()=>duplicate(true)}>复制为新规则</Button></div>}
  </Editor>
}
function Aliases({path}:{path:string}){
  return <Records title="地址别名" path={path} create="添加"
    row={(a,select)=><Row title={a.name} sub={join(a.cidr,a.comment)} onClick={select}/>}
    details={(a,close,reload)=>{
      const target=a.name?path+'/'+enc(a.name):path
      return <Editor title={a.name||'添加别名'} source={{...a,rename:a.name}} fields={[text(a.name?'rename':'name','名称',undefined,true),text('cidr','IP 地址或 CIDR',undefined,true),note]}
        onClose={close} after={reload} transform={p=>{if(p.rename===a.name)delete p.rename;return p}} request={{title:'保存别名',path:target,method:a.name?'PUT':'POST',params:{digest:a.digest}}}
        remove={a.name?{title:'删除别名 '+a.name,path:target,method:'DELETE',params:{digest:a.digest}}:undefined}/>
    }}/>
}
function Sets({path,groups}:{path:string,groups:boolean}){
  const {run}=useApp()
  const [rename,edit]=useState(false)
  const key=groups?'group':'name'
  const title=groups?'安全组':'IP 集合'
  return <Records title={title} path={path} create="创建"
    row={(g,select)=><Row title={g[key]} icon={Shield} sub={g.comment} onClick={select}/>}
    details={(g,close,reload)=>{
      if(!g[key])return <Editor title={'创建'+title} fields={[text(key,'名称',undefined,true),note]}
        onClose={close} after={reload} request={{title:'创建'+title,path}}/>
      if(rename)return <Editor title={'编辑'+title} fields={[text(key,'名称',undefined,true),note]} source={g}
        onClose={()=>edit(false)} after={()=>{close();reload()}} request={{title:'修改'+title,path,params:{rename:g[key],digest:g.digest}}}/>
      const target=path+'/'+enc(g[key])
      return <Sheet title={g[key]} onClose={close} footer={<><Button onClick={()=>edit(true)}>编辑</Button><Button variant="danger" onClick={()=>void run({title:'删除'+title+' '+g[key],method:'DELETE',path:target,danger:true,after:()=>{close();reload()}})}>删除{title}</Button></>}>
        {groups?<Rules path={target}/>:<Records title="集合成员" path={target} create="添加"
          row={(m,select)=><Row title={m.cidr} sub={join(m.comment,flag(m.nomatch)?'排除':'')} onClick={select}/>}
          details={(m,hide,refresh)=>{
            const endpoint=m.cidr?target+'/'+enc(m.cidr):target
            return <Editor title={m.cidr||'添加成员'} onClose={hide} source={m} after={refresh}
              fields={[...m.cidr?[]:[text('cidr','IP 地址或 CIDR',undefined,true)],choice('nomatch','排除该地址',yesNo,'0'),note]}
              request={{path:endpoint,title:'保存成员',method:m.cidr?'PUT':'POST',params:{digest:m.digest}}}
              remove={m.cidr?{path:endpoint,title:'移除 '+m.cidr,method:'DELETE',params:{digest:m.digest}}:undefined}/>
          }}/>}
      </Sheet>
    }}/>
}

function LogRate({options,reload}:{options:Item,reload:()=>void}){
  const [edit,show]=useState(false)
  const raw=options.log_ratelimit
  const o=typeof raw==='object'?raw:Object.fromEntries(String(raw||'1').split(',').map(p=>p.includes('=')?p.split('='):['enable',p]))
  const [rate,unit]=String(o.rate||'1/second').split('/')
  const units={second:'秒',minute:'分钟',hour:'小时',day:'天'}
  return <><Group><Row title="日志限速" sub={flag(o.enable??1)?(rate+' / '+(units[unit as keyof typeof units]??unit)+' · 突发 '+(o.burst||5)):'关闭'} onClick={()=>show(true)}/></Group>
    {edit&&<Editor title="日志限速" source={{enable:o.enable??1,rate,unit,burst:o.burst??5}} onClose={()=>show(false)} after={reload}
      fields={[enable,{...integer('rate','日志条数'),required:true},{...choice('unit','时间单位',units),required:true},{...integer('burst','突发上限'),required:true}]}
      validate={v=>{
        if(+v.rate>99)return '日志条数最多为 99'
        const seconds:Item={second:1,minute:60,hour:3600,day:86400}
        const limit=Math.floor(((Math.floor(0xffffffff/32000)+1)*10000-1)/Math.floor(10000*seconds[v.unit]/+v.rate))
        if(flag(v.enable)&&+v.burst>limit)return '当前速率下突发上限为 '+limit
      }}
      request={{title:'更新日志限速',path:'/cluster/firewall/options',method:'PUT',params:{digest:options.digest}}}
      transform={(_,v)=>({log_ratelimit:'enable='+v.enable+',rate='+v.rate+'/'+v.unit+',burst='+v.burst})}/>}
  </>
}

function VNetFirewall(){
  const nets=useQuery<Item[]>('/cluster/sdn/vnets',{running:1})
  const [id,choose]=useState(''),[edit,show]=useState(false)
  const selected=id||nets.data?.[0]?.vnet
  const base='/cluster/sdn/vnets/'+enc(selected||'')+'/firewall'
  const q=useQuery(selected?base+'/options':'')
  if(!selected)return <State {...nets} empty retry={nets.reload}/>
  return <>
    <Field label="VNet"><select value={selected} onChange={e=>choose(e.target.value)}>
      {nets.data?.map(n=><option key={n.vnet} value={n.vnet}>{join(n.zone,n.vnet)}</option>)}
    </select></Field>
    <State {...q} retry={q.reload}/>
    {q.data&&<Row title="转发选项" sub={q.data.policy_forward} end={<Status value={flag(q.data.enable)?'enabled':'disabled'}/>} onClick={()=>show(true)}/>}
    {edit&&<Editor title={selected+' · 转发选项'} fields={[{...enable,initial:'0'},choice('policy_forward','默认转发策略',{DROP:'丢弃',ACCEPT:'允许'}),
      choice('log_level_forward','转发日志',logLevels)]} source={q.data} onClose={()=>show(false)} after={q.reload}
      request={{path:base+'/options',method:'PUT',params:{digest:q.data?.digest},title:'修改 VNet 防火墙',detail:risk,danger:true}}/>}
    <Rules key={selected} path={base+'/rules'}/>
  </>
}
