import {useState} from 'react'
import {DCOptions} from './DCOptions'
import {CalendarClock,FileText,Layers,Play,RefreshCw,Server} from 'lucide-react'
import {api,duration,enc,isGuest,label,timestamp,useApp,useQuery,type Resource} from '../core'
import {Button,Facts,Field,Group,Row,Section,Sheet,State,Status} from '../ui'
import {stringValue,backupNowParams} from './params'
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

const property=(raw:Item|string|undefined,defaultKey='enabled')=>typeof raw==='object'?raw:Object.fromEntries(String(raw||'').split(',').filter(Boolean).map(x=>x.includes('=')?x.split('='):[defaultKey,x]))
const retention:Record<string,string>={last:'最近',hourly:'每小时',daily:'每天',weekly:'每周',monthly:'每月',yearly:'每年'}

function Calendar({schedule}:{schedule:string}){
  const [show,open]=useState(false)
  const q=useQuery<Item[]>(show&&schedule?'/cluster/jobs/schedule-analyze':'',{schedule,iterations:6})
  return <><Button disabled={!schedule} onClick={()=>open(true)}>预览下次触发时间</Button>
    {show&&<Sheet title={schedule} onClose={()=>open(false)}><State {...q} retry={q.reload}/>
      <Group>{q.data?.map(v=><Row key={v.timestamp} title={timestamp(v.timestamp)} sub={v.utc}/>)}</Group></Sheet>}</>
}
function Volumes({path}:{path:string}){
  const [show,open]=useState(false),[filter,set]=useState('all'),[query,find]=useState('')
  const q=useQuery(show?path+'/included_volumes':'')
  return <><Button onClick={()=>open(true)}>检查备份磁盘</Button>
    {show&&<Sheet title="备份磁盘" onClose={()=>open(false)}><div className="stack">
      <Selector value={filter} onChange={set} labels={{all:'全部',yes:'已纳入',no:'已排除'}}/>
      <input type="search" aria-label="搜索实例或磁盘" placeholder="搜索实例或磁盘" value={query} onChange={e=>find(e.target.value)}/>
      <State {...q} retry={q.reload} empty={!q.data?.children?.length}/>
      {q.data?.children?.map((g:Item)=>{
        const disks=(g.children||[]).filter((d:Item)=>(filter==='all'||flag(d.included)===(filter==='yes'))&&
          join(g.id,g.name,d.id,d.name).toLowerCase().includes(query.toLowerCase()))
        return !!disks.length&&<details key={g.id} open><summary>{join(g.id,g.name)}</summary>
          <Group>{disks.map((d:Item)=><Row key={d.id} title={join(d.id,d.name)} sub={d.reason} end={flag(d.included)?'纳入':'排除'}/>)}</Group></details>
      })}
    </div></Sheet>}</>
}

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
  const {resources}=useApp()
  const guests=Object.fromEntries(resources.filter(isGuest).map(g=>[String(g.vmid),join(g.vmid,label(g),g.node)]))
  const poolIds=[...new Set(resources.filter(g=>g.pool).map(g=>g.pool))]
  const prune=property(b['prune-backups']),performance=property(b.performance),fleece=property(b.fleecing)
  const n=(key:string,label:string,min=0):Input=>({key,label,kind:'number',min,clear:'delete'})
  const [now,setNow]=useState(false)
  const path='/cluster/backup'+(b.id?'/'+enc(b.id):'')
  const scope=b.pool?'pool':b.vmid?'vmid':'all'
  const fields:Input[]=[
    {...text('id','计划 ID','自动生成'),when:()=>!b.id},
    choice('enabled','启用',yesNo,'1'),
    {...text('schedule','执行时间','02:00',true),hint:'例如每天 02:00，或 mon,wed,fri 23:00'},
    choice('repeat-missed','补跑错过的任务',yesNo),
    {...choice('node','节点',nodes),clear:'delete'},
    Object.keys(stores).length?{...choice('storage','备份存储',stores),required:true}:text('storage','备份存储','local',true),
    {...choice('scope','选择范围',{all:'全部实例',vmid:'指定实例',pool:'资源池'},scope),required:true},
    {key:'exclude',label:'排除实例',choices:guests,multi:true,when:v=>v.scope==='all',clear:'delete'},
    {key:'vmid',label:'指定实例',choices:guests,multi:true,required:true,when:v=>v.scope==='vmid'},
    {...text('pool','资源池 ID',undefined,true),suggestions:poolIds,when:v=>v.scope==='pool'},
    choice('mode','备份模式',{snapshot:'快照',suspend:'挂起',stop:'停止'},'snapshot'),
    choice('compress','压缩方式',{zstd:'Zstandard',gzip:'GZIP',lzo:'LZO',0:'不压缩'},'zstd'),
    {...choice('keep-all','全部保留',yesNo),section:'保留策略',clear:'delete',hint:'留空沿用存储的保留策略'},
    ...Object.entries(retention).map(([k,label])=>({...n('keep-'+k,label+'保留数',1),when:(v:Item)=>v['keep-all']!=='1'})),
    {...choice('notification-mode','通知方式',{auto:'自动','notification-system':'通知系统','legacy-sendmail':'传统邮件',none:'不通知'}),section:'通知',clear:'delete'},
    {...text('mailto','收件人邮箱'),clear:'delete',when:v=>!['notification-system','none'].includes(v['notification-mode'])},
    {...choice('mailnotification','邮件时机',{always:'始终',failure:'失败时'}),clear:'delete',when:v=>!['notification-system','none'].includes(v['notification-mode'])},
    {...n('zstd','Zstandard 线程数'),section:'性能与存储',when:v=>v.compress==='zstd'},
    n('workers','QEMU 最大并发工作数',1),
    choice('fleecingEnabled','启用临时写入区',yesNo),
    {...text('fleecingStore','临时存储'),suggestions:[...new Set(resources.filter(g=>g.storage).map(g=>g.storage!))],when:v=>v.fleecingEnabled==='1'},
    {...choice('pbs-change-detection-mode','PBS 变更检测',{legacy:'传统',data:'数据',metadata:'元数据'}),clear:'delete'},
    {...text('bwlimit','带宽限制（KiB/s）'),kind:'number',min:0,clear:'delete'},
    choice('protected','保护备份',yesNo),
    {...text('notes-template','备份备注模板','{{guestname}}'),clear:'delete'},
    note]
  return <><Editor title={b.id??'新建备份计划'} fields={fields} source={{...b,...prune,workers:performance['max-workers'],fleecingEnabled:fleece.enabled,fleecingStore:fleece.storage}} onClose={close} after={reload}
    request={{title:'保存备份计划',path,method:b.id?'PUT':'POST',detail:'变更保留策略会影响后续备份清理。'}}
    validate={v=>v.scope==='vmid'&&!v.vmid?'请选择至少一个实例':undefined}
    renderField={(key,v)=>key==='schedule'?<Calendar schedule={v.schedule}/>:key==='scope'?<small>本次范围 · {resources.filter(g=>isGuest(g)&&(!v.node||g.node===v.node)&&
      (v.scope==='pool'?g.pool===v.pool:v.scope==='all'?!v.exclude.split(',').includes(String(g.vmid)):v.vmid.split(',').includes(String(g.vmid)))).map(g=>g.vmid).join('、')||'无'}</small>:null}
    transform={(p,v)=>{
      delete p.scope
      const drop=String(p.delete||'').split(',').filter(k=>k&&!k.startsWith('keep-')&&k!=='workers')
      const policy=v['keep-all']==='1'?'keep-all=1':Object.keys(retention).map(k=>'keep-'+k).filter(k=>v[k]).map(k=>k+'='+v[k]).join(',')
      for(const key of Object.keys(p))if(key.startsWith('keep-'))delete p[key]
      if(policy)p['prune-backups']=policy
      else if(b['prune-backups'])drop.push('prune-backups')
      if('workers' in p||performance['max-workers']&&!v.workers){
        const value=stringValue({...performance,'max-workers':v.workers||undefined})
        if(value)p.performance=value;else drop.push('performance')
      }
      delete p.workers
      if('fleecingEnabled' in p||v.fleecingEnabled==='1')p.fleecing='enabled='+v.fleecingEnabled+(v.fleecingEnabled==='1'&&v.fleecingStore?',storage='+v.fleecingStore:'')
      delete p.fleecingEnabled;delete p.fleecingStore
      p.delete=drop.join(',')||undefined
      if(v.scope==='all')p.all=1
      if(b.id&&v.scope!==scope){
        const removed=[p.delete,b.all?'all':'',b.vmid?'vmid':'',b.pool?'pool':'',b.exclude?'exclude':''].filter(Boolean)
        if(removed.length)p.delete=removed.join(',')
      }
      return p
    }}
    remove={b.id?{path,method:'DELETE',title:'删除备份计划 '+b.id}:undefined}>
    {b['next-run']&&<Facts data={{下次执行:timestamp(b['next-run'])}}/>}
    {b.id&&<Volumes path={path}/>}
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

export function Replication({vmid}:{vmid?:number}={}){
  return <Records title="存储复制" path="/cluster/replication" create="创建" filter={r=>!vmid||r.id.startsWith(vmid+'-')}
    row={(r,select)=><Row icon={RefreshCw} title={join(r.id,r.source&&r.source+' → '+r.target||r.target)}
      sub={join(r.schedule??'*/15',r.comment)} end={enabled(!flag(r.disable))} onClick={select}/>}
    details={(item,close,reload)=><Replica {...{item,close,reload,vmid}}/>}/>
}
function Replica({item:r,close,reload,vmid}:EditProps&{vmid?:number}){
  const {resources,run}=useApp()
  const {nodes}=useTargets()
  const path='/cluster/replication'+(r.id?'/'+enc(r.id):'')
  const list=useQuery<Item[]>(r.id?'':'/cluster/replication')
  const guests=Object.fromEntries(resources.filter(g=>isGuest(g)&&(!vmid||g.vmid===vmid)).map(g=>[String(g.vmid),join(g.vmid,label(g),g.node)]))
  const src=r.source||resources.find(g=>g.vmid===Number(r.id?.split('-')[0]))?.node
  const job=r.id&&src?'/nodes/'+enc(src)+'/replication/'+enc(r.id):''
  const q=useQuery(job?job+'/status':'',undefined,5000)
  const [log,showLog]=useState(false)
  if(log)return <Sheet title={'复制日志 · '+r.id} onClose={()=>showLog(false)}><Log path={job+'/log'}/></Sheet>
  return <Editor title={r.id||'新建复制计划'} onClose={close} after={reload} source={r}
    fields={[
      {...choice('guest','实例',guests,vmid?String(vmid):undefined),required:true,when:()=>!r.id},
      {...choice('target','目标节点',nodes),required:true,when:()=>!r.id},
      {...text('schedule','执行时间','*/15'),hint:'*/15 表示每 15 分钟',clear:'delete'},
      {...text('rate','速率限制（MB/s）'),clear:'delete'},disabled,note]}
    validate={v=>{
      if(r.id)return
      if(!list.data)return list.error||'正在检查现有任务'
      if(resources.find(g=>String(g.vmid)===v.guest)?.node===v.target)return '目标节点不能是源节点'
      if(list.data.some(t=>t.id.startsWith(v.guest+'-')&&t.target===v.target))return '该实例已有同一目标节点的复制计划'
    }} transform={(p,v)=>{
      if(!r.id){
        let n=0
        const taken=new Set(list.data?.map(t=>t.id))
        while(taken.has(v.guest+'-'+n))n++
        p.id=v.guest+'-'+n;delete p.guest
      }
      return p
    }}
    request={{title:'保存复制计划',path,method:r.id?'PUT':'POST',params:r.id?{}:{type:'local'}}}
    remove={r.id?{path,method:'DELETE',title:'移除复制计划 '+r.id,detail:'目标节点上的副本也将被移除。'}:undefined}>
    {job&&<>
      <Facts data={{源节点:src,目标:r.target,状态:q.data?.remove_job?'等待移除':q.data?.pid?'同步中':q.data?.error?'失败':flag(r.disable)?'已禁用':'等待同步',上次耗时:duration(q.data?.duration),上次同步:timestamp(q.data?.last_sync),下次同步:timestamp(q.data?.next_sync),错误:q.error||q.data?.error}}/>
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
export function HighAvailability({guest}:{guest?:Resource}={}){
  const [tab,show]=useState('resources')
  const {resources}=useApp()
  const sid=guest?(guest.type==='qemu'?'vm:':'ct:')+guest.vmid:undefined
  const live=useQuery<Item[]>(tab==='resources'?'/cluster/ha/status/current':'',undefined,10000)
  const current=tab as HASection
  const key=haKeys[current]
  return <>
    {!guest&&<Selector labels={haSections} value={tab} onChange={show}/>}
    {tab==='status'?<HAStatus/>:
      <Records key={tab} title={'HA '+haSections[current]} path={'/cluster/ha/'+tab}
        create={sid&&live.data?.some(x=>x.sid===sid)?undefined:'添加'} filter={r=>!sid||r.sid===sid}
        row={(r,select)=>{
          const status=live.data?.find(t=>t.sid===r.sid)
          const guestInfo=resources.find(g=>g.vmid===Number(r.sid?.split(':')[1]))
          const conflict=Object.keys(r.errors||{}).length>0
          return <Row danger={conflict} icon={tab==='resources'?Server:Layers} title={join(r[key],guestInfo?.name,conflict?'规则冲突':'')}
            sub={join(status?.node||guestInfo?.node,status?.request_state&&'请求 '+status.request_state,status?.crm_state&&'CRM '+status.crm_state,r.comment)}
            end={(status?.state||r.state)&&<Status value={status?.state||r.state}/>} onClick={select}/>
        }}
        details={(item,close,reload)=><HAEditor {...{item,close,reload:()=>{reload();live.reload()},tab:current,sid}}/>}/>}
  </>
}
function HAEditor({item,close,reload,tab,sid}:EditProps&{tab:HASection,sid?:string}){
  const {nodes,guests}=useTargets()
  const {run}=useApp()
  const [target,setTarget]=useState('')
  const [rule]=useState(()=>tab==='rules'&&!item.rule?'ha-rule-'+crypto.randomUUID().slice(0,13):'')
  const id=item[haKeys[tab]]
  const path='/cluster/ha/'+tab+(id?'/'+enc(id):'')
  const q=useQuery(id?path:'')
  if(id&&!q.data)return <Sheet title={id} onClose={close}><State {...q} retry={q.reload}/></Sheet>
  const r=q.data??{}
  const nodeList=text('nodes','节点及优先级','pve1:2,pve2:1',true)
  const fields:Input[]=tab==='resources'?[
    {...choice('sid','实例',sid?{[sid]:guests[sid]||sid}:guests,sid),required:true,when:()=>!id},
    choice('state','请求状态',{started:'启动',stopped:'停止',enabled:'启用',disabled:'禁用',ignored:'忽略'},'started'),
    {...text('max_restart','最大重启次数','1'),kind:'number',min:0},
    {...text('max_relocate','最大重定位次数','1'),kind:'number',min:0},
    choice('failback','恢复后自动回切',yesNo),choice('auto-rebalance','自动再平衡',yesNo),
    {...text('group','旧版 HA 组'),clear:'delete'},note
  ]:tab==='rules'?[
    {...text('rule','规则 ID',undefined,true),initial:rule,when:()=>!id},
    {...choice('type','规则类型',{'node-affinity':'节点亲和','resource-affinity':'资源亲和'},'node-affinity'),when:()=>!id,required:true},
    {key:'resources',label:'HA 资源',multi:true,choices:guests,required:true},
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
  const errors:Item=item.errors||r.errors||{}
  return <Editor title={id||'添加 HA '+haSections[tab]} onClose={close} after={reload} fields={fields} source={r}
    validate={v=>{
      if(tab!=='rules')return
      const ids=v.resources.split(/[,;\s]+/).filter(Boolean)
      if(ids.length<(v.type==='resource-affinity'?2:1))return '资源数量不足'
      const unknown=ids.filter(k=>!guests[k])
      if(unknown.length)return '实例不存在或不可见 · '+unknown.join('、')
    }}
    transform={(p,v)=>tab==='rules'?{...p,type:v.type,resources:v.resources.split(/[,;\s]+/).join(',')}:p}
    request={{path,method:id?'PUT':'POST',params:{digest:r.digest},title:'保存 HA '+haSections[tab],detail:'变更可能触发资源启停或迁移。',danger:true}}
    remove={id?{path,method:'DELETE',title:'移除 '+id}:undefined}>
    {Object.keys(errors).length>0&&<Section title="规则冲突">
      <Group>{Object.entries(errors).map(([key,list])=><Row key={key} danger title={key} sub={[list].flat().join(' · ')}/>)}</Group>
    </Section>}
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

function HAStatus(){
  const {run,permissions:{can}}=useApp()
  const path='/cluster/ha/status'
  const status=useQuery<Item[]>(path+'/current',undefined,8000)
  const fencing=status.data?.find(t=>t.type==='fencing')
  const state=fencing?.['armed-state']
  const arm=state==='disarmed'
  const [mode,set]=useState('freeze')
  const labels:Item={master:'管理器',quorum:'仲裁',service:'服务',lrm:'节点',fencing:'隔离'}
  const toggle=()=>void run({path:path+(arm?'/arm-ha':'/disarm-ha'),title:arm?'启用 HA':'解除 HA 保护',
    detail:arm?'资源可能重新分配到首选节点。':'解除期间资源故障不会自动恢复。'+(mode==='freeze'?'现有资源将被冻结。':'HA 将忽略受管资源。'),
    params:arm?undefined:{'resource-mode':mode},danger:true,verify:arm?undefined:'HA',after:status.reload})
  return <>
    <Section title="高可用状态">
      <State {...status} empty={!status.data?.length} retry={status.reload}/>
      <Group>{status.data?.map(r=><Row key={r.id} title={join(labels[r.type],r.sid||r.node)}
        sub={join(r.status,r.timestamp&&timestamp(r.timestamp),r.resource_mode,r['armed-state'],
          flag(r['maintenance-request-queued'])?'维护请求排队中':flag(r['maintenance-requested'])?'已请求维护':'')}
        end={r.type==='quorum'?(flag(r.quorate)?'正常':'不足'):r.state}/>)}</Group>
    </Section>
    {state&&can('/','Sys.Console')&&<div className="stack panel pad">
      {!arm&&<Field label="解除后的资源模式"><select value={mode} onChange={e=>set(e.target.value)}>
        <option value="freeze">冻结</option><option value="ignore">忽略</option></select></Field>}
      <Button variant={arm?'primary':'danger'} disabled={state==='disarming'} onClick={toggle}>{arm?'启用 HA':state==='disarming'?'正在解除保护':'解除 HA 保护'}</Button>
    </div>}
    <DCOptions only="crs"/>
    <details className="infra-editor-section"><summary>Watchdog 隔离机制</summary>
      <small>HA 节点失去仲裁且无法继续刷新看门狗时，会自动重启。隔离完成后，其他节点才可接管其资源，避免同一磁盘被多处同时写入。</small>
    </details>
  </>
}
