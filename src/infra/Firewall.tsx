import {useState} from 'react'
import {ArrowDownLeft,ArrowUpRight,ListFilter,Shield,ShieldCheck} from 'lucide-react'
import {enc,resourcePath,useApp,useQuery,type Resource} from '../core'
import {Button,Facts,Group,Row,Sheet,State,Status} from '../ui'
import {choice,Editor,enable,flag,join,Log,names,note,Records,Selector,text,yesNo,type Input,type Item} from './shared'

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
  if(!r)sections.groups='安全组'
  else sections.log='日志'
  const fields:Input[]=[{...enable,initial:node?'1':'0'}]
  if(!node)fields.push(choice('policy_in','默认入站策略',policies,'DROP'),choice('policy_out','默认出站策略',policies,'ACCEPT'))
  if(r){
    fields.push(choice('log_level_in','入站日志',logLevels,'nolog'),choice('log_level_out','出站日志',logLevels,'nolog'),choice('ndp','邻居发现',yesNo,'1'))
    if(!node)fields.push(choice('dhcp','DHCP',yesNo),choice('macfilter','MAC 过滤',yesNo),choice('ipfilter','IP 过滤',yesNo),choice('radv','路由通告',yesNo))
    else fields.push(choice('protection_synflood','SYN 泛洪防护',yesNo),choice('tcpflags','检查 TCP 标记',yesNo))
  }else fields.push(choice('ebtables','ebtables',yesNo),choice('policy_forward','默认转发策略',{ACCEPT:'允许',DROP:'丢弃'}))
  return <div className="stack">
    <State {...options} retry={options.reload}/>
    {o&&<Group><Row icon={ShieldCheck} title="防火墙选项" onClick={()=>edit(true)}
      sub={node?r.node:join('入站 '+(o.policy_in??'DROP'),'出站 '+(o.policy_out??'ACCEPT'))}
      end={<Status value={flag(o.enable??node)?'enabled':'disabled'}/>}/></Group>}
    {editing&&<Editor title="防火墙选项" fields={fields} source={o} onClose={()=>edit(false)} after={options.reload}
      request={{path:path+'/options',method:'PUT',title:'更新防火墙',detail:risk,danger:true,params:{digest:o.digest}}}/>}
    <Selector labels={sections} value={tab} onChange={set}/>
    {tab==='rules'&&<Rules path={path+'/rules'}/>}
    {tab==='aliases'&&<Aliases path={path+'/aliases'}/>}
    {(tab==='groups'||tab==='ipset')&&<Sets key={tab} path={path+'/'+tab} groups={tab==='groups'}/>}
    {tab==='log'&&<Log path={path+'/log'}/>}
  </div>
}
function Rules({path}:{path:string}){
  return <Records title="防火墙规则" path={path} create="添加"
    row={(r,select)=><Row icon={r.type==='in'?ArrowDownLeft:r.type==='out'?ArrowUpRight:ListFilter}
      title={join('#'+r.pos,directions[r.type],r.action,r.proto,r.dport)}
      sub={join(r.comment,r.macro,r.source,r.dest&&'→ '+r.dest)} end={<Status value={flag(r.enable)?'enabled':'disabled'}/>} onClick={select}/>}
    details={(r,close,reload)=><Rule path={path} r={r} close={close} reload={reload}/>}/>
}
function Rule({path,r,close,reload}:{path:string,r:Item,close:()=>void,reload:()=>void}){
  const edit=r.pos!=null
  const target=edit?path+'/'+r.pos:path
  const [move,showMove]=useState(false)
  const regular=(v:Record<string,string>)=>v.type!=='group'
  const fields:Input[]=[
    {...enable,initial:'0'},
    {...choice('type','方向',directions,'in'),required:true},
    {...choice('action','动作',policies,'ACCEPT'),required:true,when:regular},
    {...text('group','安全组名称',undefined,true),when:v=>!regular(v),initial:r.type==='group'?r.action:''},
    text('iface','接口','net0'),
    ...[text('source','源地址','10.0.0.0/8'),text('dest','目标地址'),text('proto','协议','tcp'),
      text('sport','源端口'),text('dport','目标端口','80,443'),text('macro','宏','SSH'),text('icmp-type','ICMP 类型'),
      choice('log','日志级别',logLevels)].map(f=>({...f,when:regular})),
    note
  ]
  if(move)return <Editor title="移动规则" fields={[{...text('moveto','新位置',undefined,true),kind:'number',min:0}]} onClose={()=>showMove(false)} after={()=>{close();reload()}}
    request={{title:'移动规则 #'+r.pos,path:target,method:'PUT',detail:risk,danger:true,params:{digest:r.digest}}}/>
  return <Editor title={edit?'规则 #'+r.pos:'添加规则'} source={r.type==='group'?{...r,action:'ACCEPT'}:r} fields={fields.map(f=>({...f,clear:'delete'}))}
    onClose={close} after={reload}
    request={{title:'更新防火墙规则',path:target,method:edit?'PUT':'POST',params:{digest:r.digest},danger:true,detail:risk}}
    transform={(p,v)=>v.type==='group'?{...p,action:v.group,group:undefined}:p}
    remove={edit?{title:'删除规则 #'+r.pos,path:target,method:'DELETE',params:{digest:r.digest},detail:risk}:undefined}>
    {edit&&<Button onClick={()=>showMove(true)}>更改规则顺序</Button>}
  </Editor>
}
function Aliases({path}:{path:string}){
  return <Records title="地址别名" path={path} create="添加"
    row={(a,select)=><Row title={a.name} sub={join(a.cidr,a.comment)} onClick={select}/>}
    details={(a,close,reload)=>{
      const target=a.name?path+'/'+enc(a.name):path
      return <Editor title={a.name||'添加别名'} source={a} fields={[...a.name?[]:[text('name','名称',undefined,true)],text('cidr','IP 地址或 CIDR',undefined,true),note]}
        onClose={close} after={reload} request={{title:'保存别名',path:target,method:a.name?'PUT':'POST',params:{digest:a.digest}}}
        remove={a.name?{title:'删除别名 '+a.name,path:target,method:'DELETE',params:{digest:a.digest}}:undefined}/>
    }}/>
}
function Sets({path,groups}:{path:string,groups:boolean}){
  const {run}=useApp()
  const key=groups?'group':'name'
  const title=groups?'安全组':'IP 集合'
  return <Records title={title} path={path} create="创建"
    row={(g,select)=><Row title={g[key]} icon={Shield} sub={g.comment} onClick={select}/>}
    details={(g,close,reload)=>{
      if(!g[key])return <Editor title={'创建'+title} fields={[text(key,'名称',undefined,true),note]}
        onClose={close} after={reload} request={{title:'创建'+title,path}}/>
      const target=path+'/'+enc(g[key])
      return <Sheet title={g[key]} onClose={close} footer={<Button variant="danger" onClick={()=>void run({title:'删除'+title+' '+g[key],method:'DELETE',path:target,danger:true,after:()=>{close();reload()}})}>删除{title}</Button>}>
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
