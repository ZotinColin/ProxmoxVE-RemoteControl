import {useState} from 'react'
import {CalendarClock,FileText,Layers,Play,RefreshCw,Server} from 'lucide-react'
import {api,enc,isGuest,label,timestamp,useApp,useQuery} from '../core'
import {Button,Facts,Field,Group,Row,Sheet,State,Status} from '../ui'
import {backupNowParams} from './params'
import {choice,Editor,flag,join,Log,names,note,Records,Selector,text,yesNo,type Input,type Item} from './shared'

function useTargets(){
  const {resources}=useApp()
  const nodes=resources.filter(v=>v.type==='node').map(v=>v.node)
  const stores=[...new Set(resources.filter(v=>v.type==='storage'&&v.content?.includes('backup')).map(v=>v.storage!))]
  const guests=Object.fromEntries(resources.filter(v=>isGuest(v)&&!v.template).map(v=>{
    const sid=(v.type==='qemu'?'vm:':'ct:')+v.vmid
    return [sid,sid+' · '+label(v)]
  }))
  return {nodes:names(nodes),guests,stores:names(stores)}
}
const enabled=(on:boolean)=><Status value={on?'enabled':'disabled'}/>
const disabled=choice('disable','禁用',yesNo,'0')
type EditProps={item:Item,close:()=>void,reload:()=>void}

export function Backups(){
  const [view,show]=useState('plans')
  return <>
    <Selector labels={{plans:'备份计划',missing:'未覆盖实例'}} value={view} onChange={show}/>
    {view==='plans'?<Records title="定时备份" path="/cluster/backup" create="创建"
      row={(b,select)=><Row icon={CalendarClock} title={join(b.schedule,b.storage)} sub={join(b.node||'全部节点',b.pool||b.vmid||'全部实例',b.comment)} end={enabled(flag(b.enabled??1))} onClick={select}/>}
      details={(item,close,reload)=><BackupEditor {...{item,close,reload}}/>}/>:
      <Records title="未纳入计划" path="/cluster/backup-info/not-backed-up" row={g=><Row title={g.name??g.vmid} sub={join(g.type,g.vmid)}/>}/>}
  </>
}
function BackupEditor({item:b,close,reload}:EditProps){
  const {nodes,stores}=useTargets()
  const [now,setNow]=useState(false)
  const path='/cluster/backup'+(b.id?'/'+enc(b.id):'')
  const scope=b.pool?'pool':b.vmid?'vmid':'all'
  const fields:Input[]=[
    choice('enabled','启用',yesNo,'1'),
    {...text('schedule','执行时间','02:00',true),hint:'例如每天 02:00，或 mon,wed,fri 23:00'},
    {...choice('node','节点',nodes),clear:'delete'},
    Object.keys(stores).length?{...choice('storage','备份存储',stores),required:true}:text('storage','备份存储','local',true),
    {...choice('scope','选择范围',{all:'全部实例',vmid:'指定实例',pool:'资源池'},scope),required:true},
    {...text('exclude','排除的实例 ID','100,101'),when:v=>v.scope==='all',clear:'delete'},
    {...text('vmid','实例 ID','100,101',true),when:v=>v.scope==='vmid'},
    {...text('pool','资源池 ID',undefined,true),when:v=>v.scope==='pool'},
    choice('mode','备份模式',{snapshot:'快照',suspend:'挂起',stop:'停止'},'snapshot'),
    choice('compress','压缩方式',{zstd:'Zstandard',gzip:'GZIP',lzo:'LZO',0:'不压缩'},'zstd'),
    {...text('prune-backups','保留策略','keep-last=3,keep-weekly=2'),clear:'delete'},
    {...text('bwlimit','带宽限制（KiB/s）'),kind:'number',min:0,clear:'delete'},
    choice('protected','保护备份',yesNo),
    {...text('notes-template','备份备注模板','{{guestname}}'),clear:'delete'},
    note]
  return <><Editor title={b.id??'新建备份计划'} fields={fields} source={b} onClose={close} after={reload}
    request={{title:'保存备份计划',path,method:b.id?'PUT':'POST',detail:'变更保留策略会影响后续备份清理。'}}
    transform={(p,v)=>{
      delete p.scope
      if(v.scope==='all')p.all=1
      if(b.id&&v.scope!==scope){
        const removed=[p.delete,b.all?'all':'',b.vmid?'vmid':'',b.pool?'pool':'',b.exclude?'exclude':''].filter(Boolean)
        if(removed.length)p.delete=removed.join(',')
      }
      return p
    }}
    remove={b.id?{path,method:'DELETE',title:'删除备份计划 '+b.id}:undefined}>
    {b['next-run']&&<Facts data={{下次执行:timestamp(b['next-run'])}}/>}
    {b.id&&<Button icon={Play} onClick={()=>setNow(true)}>立即运行已保存的计划</Button>}
  </Editor>
  {now&&<RunBackup job={b} close={close} cancel={()=>setNow(false)}/>}</>
}

type BackupResult={node:string,upid?:string,error?:string}
function RunBackup({job,close,cancel}:{job:Item,close:()=>void,cancel:()=>void}){
  const {open,resources,demo,refresh}=useApp()
  const nodes=resources.filter(r=>r.type==='node'&&(!job.node||r.node===job.node))
  const [busy,setBusy]=useState(false)
  const [results,setResults]=useState<BackupResult[]>([])
  const online=nodes.filter(r=>r.status==='online')
  async function start(){
    setBusy(true)
    const params=backupNowParams(job)
    for(const {node} of online){
      try{
        const upid=await api<string>('/nodes/'+enc(node)+'/vzdump','POST',params)
        setResults(old=>[...old,{node,upid}])
      }catch(err){setResults(old=>[...old,{node,error:(err as Error).message}])}
    }
    setBusy(false)
    refresh()
  }
  const finished=!!results.length&&!busy
  return <Sheet title="立即执行备份" onClose={()=>{if(!busy)finished?close():cancel()}}>
    <div className="stack">
      <Facts data={{计划:job.id,存储:job.storage,模式:job.mode,实例:job.vmid||job.pool||'全部',排除:job.exclude,
        执行节点:online.map(n=>n.node).join(', '),跳过离线节点:nodes.filter(n=>n.status!=='online').map(n=>n.node).join(', ')}}/>
      {!finished&&<>
        <small>将按已保存的计划执行，包含备份保留策略。挂起或停止模式可能中断实例服务。</small>
        {demo&&<small>演示集群仅供查看。</small>}
        <Button disabled={busy||!online.length||demo} variant="primary" onClick={()=>void start()}>{busy?'正在提交…':'确认执行'}</Button>
      </>}
      {!!results.length&&<Group>{results.map(({node,upid,error})=><Row key={node} title={node} sub={error||'已提交'} danger={!!error}
        onClick={finished&&upid?()=>{close();open({kind:'task',node,upid})}:undefined}/>)}</Group>}
    </div>
  </Sheet>
}

export function Replication(){
  return <Records title="存储复制" path="/cluster/replication" create="创建"
    row={(r,select)=><Row icon={RefreshCw} title={join(r.id,r.source&&r.source+' → '+r.target||r.target)}
      sub={join(r.schedule??'*/15',r.comment)} end={enabled(!flag(r.disable))} onClick={select}/>}
    details={(item,close,reload)=><Replica {...{item,close,reload}}/>}/>
}
function Replica({item:r,close,reload}:EditProps){
  const {resources,run}=useApp()
  const {nodes}=useTargets()
  const path='/cluster/replication'+(r.id?'/'+enc(r.id):'')
  const src=r.source||resources.find(g=>g.vmid===Number(r.id?.split('-')[0]))?.node
  const job=r.id&&src?'/nodes/'+enc(src)+'/replication/'+enc(r.id):''
  const q=useQuery(job?job+'/status':'')
  const [log,showLog]=useState(false)
  if(log)return <Sheet title={'复制日志 · '+r.id} onClose={()=>showLog(false)}><Log path={job+'/log'}/></Sheet>
  return <Editor title={r.id||'新建复制计划'} onClose={close} after={reload} source={r}
    fields={[
      {...text('id','实例 ID 与任务号','100-0',true),when:()=>!r.id},
      {...choice('target','目标节点',nodes),required:true,when:()=>!r.id},
      {...text('schedule','执行时间','*/15'),hint:'*/15 表示每 15 分钟',clear:'delete'},
      {...text('rate','速率限制（MB/s）'),clear:'delete'},disabled,note]}
    request={{title:'保存复制计划',path,method:r.id?'PUT':'POST',params:r.id?{}:{type:'local'}}}
    remove={r.id?{path,method:'DELETE',title:'移除复制计划 '+r.id,detail:'目标节点上的副本也将被移除。'}:undefined}>
    {job&&<>
      <Facts data={{源节点:src,目标:r.target,上次同步:timestamp(q.data?.last_sync),下次同步:timestamp(q.data?.next_sync),错误:q.error||q.data?.error}}/>
      <div className="actions">
        <Button icon={Play} onClick={()=>void run({path:job+'/schedule_now',title:'立即安排复制',detail:r.id,after:q.reload})}>立即复制</Button>
        <Button icon={FileText} onClick={()=>showLog(true)}>日志</Button>
      </div>
    </>}
  </Editor>
}

const haSections={resources:'资源',rules:'规则',status:'状态',groups:'旧版组'}
type HASection=keyof typeof haSections
const haKeys={resources:'sid',rules:'rule',groups:'group',status:'id'}
export function HighAvailability(){
  const [tab,show]=useState('resources')
  const current=tab as HASection
  const key=haKeys[current]
  return <>
    <Selector labels={haSections} value={tab} onChange={show}/>
    {tab==='status'?<Records title="HA 状态" path="/cluster/ha/status/current"
      row={r=><Row title={r.id} sub={join(r.node,r.state)} end={<Status value={r.status}/>}/>}/>:
      <Records key={tab} title={'HA '+haSections[current]} path={'/cluster/ha/'+tab} create="添加"
        row={(r,select)=><Row icon={tab==='resources'?Server:Layers} title={r[key]} sub={join(r.type,r.comment)} end={r.state&&<Status value={r.state}/>} onClick={select}/>}
        details={(item,close,reload)=><HAEditor {...{item,close,reload,tab:current}}/>}/>}
  </>
}
function HAEditor({item,close,reload,tab}:EditProps&{tab:HASection}){
  const {nodes,guests}=useTargets()
  const {run}=useApp()
  const [target,setTarget]=useState('')
  const id=item[haKeys[tab]]
  const path='/cluster/ha/'+tab+(id?'/'+enc(id):'')
  const q=useQuery(id?path:'')
  if(id&&!q.data)return <Sheet title={id} onClose={close}><State {...q} retry={q.reload}/></Sheet>
  const r=q.data??{}
  const nodeList=text('nodes','节点及优先级','pve1:2,pve2:1',true)
  const fields:Input[]=tab==='resources'?[
    {...choice('sid','实例',guests),required:true,when:()=>!id},
    choice('state','请求状态',{started:'启动',stopped:'停止',enabled:'启用',disabled:'禁用',ignored:'忽略'},'started'),
    {...text('max_restart','最大重启次数','1'),kind:'number',min:0},
    {...text('max_relocate','最大重定位次数','1'),kind:'number',min:0},
    {...text('group','旧版 HA 组'),clear:'delete'},note
  ]:tab==='rules'?[
    {...text('rule','规则 ID',undefined,true),when:()=>!id},
    {...choice('type','规则类型',{'node-affinity':'节点亲和','resource-affinity':'资源亲和'},'node-affinity'),when:()=>!id,required:true},
    text('resources','HA 资源','vm:100,ct:101',true),
    {...nodeList,when:v=>v.type==='node-affinity'},
    {...choice('strict','严格限制',yesNo,'0'),when:v=>v.type==='node-affinity'},
    {...choice('affinity','亲和方向',{positive:'亲和',negative:'反亲和'},'positive'),required:true},
    disabled,note
  ]:[
    {...text('group','组 ID',undefined,true),when:()=>!id},
    nodeList,choice('restricted','限制节点',yesNo,'0'),choice('nofailback','禁止故障回切',yesNo,'0'),note
  ]
  function move(action:string){
    void run({title:action==='migrate'?'请求在线迁移':'停机并迁移',detail:id+' → '+target,path:path+'/'+action,
      params:{node:target},danger:true,after:()=>{close();reload()}})
  }
  return <Editor title={id||'添加 HA '+haSections[tab]} onClose={close} after={reload} fields={fields} source={r}
    request={{path,method:id?'PUT':'POST',params:{digest:r.digest},title:'保存 HA '+haSections[tab],detail:'变更可能触发资源启停或迁移。',danger:true}}
    remove={id?{path,method:'DELETE',title:'移除 '+id}:undefined}>
    {id&&tab==='resources'&&<>
      <Field label="迁移目标"><select value={target} onChange={e=>setTarget(e.target.value)}>
        <option value="">选择节点</option>{Object.keys(nodes).map(n=><option key={n}>{n}</option>)}
      </select></Field>
      <div className="actions">
        <Button disabled={!target} onClick={()=>move('migrate')}>在线迁移</Button>
        <Button disabled={!target} onClick={()=>move('relocate')}>停机迁移</Button>
      </div>
    </>}
  </Editor>
}
