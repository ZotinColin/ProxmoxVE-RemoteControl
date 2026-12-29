import {useState} from 'react'
import {Copy,RefreshCw} from 'lucide-react'
import {duration,timestamp,useApp,useQuery,type Params} from '../core'
import {Button,Facts,Field,Group,Row,Section,Sheet,State,Status} from '../ui'
import {flag,join,Selector,type Item} from './shared'
import {changesText,majorReleases,versionReport} from './nodeConfig'

function CopyText({text,label='复制清单'}:{text:string,label?:string}){
  const [state,set]=useState('')
  return <Button disabled={!text} icon={Copy} onClick={async()=>{
    try{await navigator.clipboard.writeText(text);set('已复制')}catch{set('复制失败')}
  }}>{state||label}</Button>
}

export function NodeApt({base}:{base:string}){
  const [view,show]=useState('updates')
  const path=base+'/apt'
  return <>
    <Selector labels={{updates:'更新包',repos:'软件源',versions:'版本',history:'历史'}} value={view} onChange={show}/>
    {view==='updates'&&<Updates path={path}/>}
    {view==='repos'&&<Repositories base={base}/>}
    {view==='versions'&&<Versions path={path}/>}
    {view==='history'&&<History path={path}/>}
  </>
}

function Versions({path}:{path:string}){
  const q=useQuery<Item[]>(path+'/versions')
  const report=versionReport(q.data??[])
  return <Section title="已安装组件" action={<CopyText text={report} label="复制版本报告"/>}>
    <State {...q} retry={q.reload} empty={!report}/>
    {report&&<pre className="infra-log panel pad" style={{userSelect:'text'}}>{report}</pre>}
  </Section>
}

const actions:Record<string,string>={install:'安装',upgrade:'升级',downgrade:'降级',reinstall:'重装',remove:'移除',purge:'彻底移除',disappear:'消失'}
function Updates({path}:{path:string}){
  const q=useQuery<Item[]>(path+'/update')
  const [search,find]=useState(''),[expand,toggle]=useState(false)
  const [pkg,select]=useState<Item>(),[all,show]=useState(false)
  const list=q.data??[]
  const groups=new Map<string,Item[]>()
  for(const p of list){
    if(!join(p.Package,p.Origin,p.Title).toLowerCase().includes(search.toLowerCase()))continue
    const origin=p.Origin||'其他来源'
    if(!groups.has(origin))groups.set(origin,[])
    groups.get(origin)!.push(p)
  }
  const text=changesText(list.map(p=>({package:p.Package,arch:p.Arch,action:p.OldVersion?'upgrade':'install','old-version':p.OldVersion,'new-version':p.Version})))
  return <>
    <div className="infra-log-tools"><input aria-label="搜索软件包" type="search" placeholder="软件包、来源" value={search} onChange={e=>find(e.target.value)}/>
      <Button icon={RefreshCw} aria-label="刷新包列表" onClick={q.reload}/></div>
    <State {...q} retry={q.reload} empty={!groups.size}/>
    {list.length>0&&<div className="actions infra-actions">
      <Button onClick={()=>toggle(!expand)}>{expand?'收起说明':'展开说明'}</Button>
      <Button onClick={()=>show(true)}>全部变更日志</Button>
      <CopyText text={text}/>
    </div>}
    {Array.from(groups,([origin,items])=><Section key={origin} title={join(origin,items.length)}><Group>
      {items.map((p,i)=><div key={i}>
        <Row title={join(p.Package,p.Arch)} sub={[p.OldVersion,p.Version].filter(Boolean).join(' → ')} onClick={()=>select(p)}/>
        {expand&&<div className="pad" style={{whiteSpace:'pre-wrap'}}>{p.Description||p.Title}</div>}
      </div>)}
    </Group></Section>)}
    {pkg&&<Candidate path={path} pkg={pkg} close={()=>select(undefined)}/>}
    {all&&<Sheet title="更新变更日志" onClose={()=>show(false)}><GroupedLogs path={path+'/update-changelogs'}/></Sheet>}
  </>
}

function Candidate({path,pkg:p,close}:{path:string,pkg:Item,close:()=>void}){
  const q=useQuery<string>(path+'/changelog',{name:p.Package,version:p.Version})
  return <Sheet title={p.Package} onClose={close}><div className="stack">
    <Facts data={{当前版本:p.OldVersion,候选版本:p.Version,架构:p.Arch,来源:p.Origin,优先级:p.Priority,描述:p.Description}}/>
    <Section title="候选版本的变更日志"><State {...q} retry={q.reload} empty={!q.data}/>
      {q.data&&<pre className="infra-log">{q.data}</pre>}
    </Section>
  </div></Sheet>
}

const desc:Record<string,string>={enterprise:'稳定更新，需要有效订阅','no-subscription':'无需订阅，适合测试环境',test:'预发布软件包，限测试环境'}
function Repositories({base}:{base:string}){
  const {run}=useApp()
  const path=base+'/apt/repositories'
  const q=useQuery(path),sub=useQuery(base+'/subscription')
  const digest=q.data?.digest
  const files:Item[]=q.data?.files??[],standard:Item[]=q.data?.['standard-repos']??[]
  const enabled=(handle:string)=>flag(standard.find(s=>s.handle===handle)?.status)
  const hasSub=sub.data?.status?.toLowerCase()==='active'
  const suites=new Set<string>()
  const rows=files.flatMap(f=>f.repositories.map((r:Item,index:number)=>{
    const infos:Item[]=q.data.infos?.filter((i:Item)=>i.path===f.path&&+i.index===index)??[]
    const origin=infos.find(i=>i.kind==='origin')?.message
    const active=flag(r.Enabled)
    if(active&&/^(Debian|Proxmox)/i.test(origin))for(const suite of r.Suites??[])suites.add(suite.split('-')[0])
    return {path:f.path,index,r,active,origin,warnings:infos.filter(i=>i.kind!=='origin')}
  }))
  const hints=[
    enabled('enterprise')&&sub.data&&!hasSub&&'企业源已启用，但此节点没有有效订阅。',
    hasSub&&!enabled('enterprise')&&'当前订阅有效，尚未启用企业源。',
    enabled('test')&&'已启用测试源，不建议用于生产节点。',
    enabled('no-subscription')&&'已启用无订阅软件源，建议在生产环境使用企业源。',
    standard.length&&!standard.some(s=>flag(s.status))?'没有启用标准 Proxmox 软件源。':'',
    suites.size>1&&'检测到多个发行套件 · '+[...suites].join('、'),
    rows.some(row=>row.active&&row.warnings.length)&&'部分启用的软件源存在警告，请展开对应条目核查。'
  ].filter(Boolean)
  return <div className="stack">
    <Section title="软件源检查" action={<Button variant="plain" icon={RefreshCw} aria-label="刷新软件源" onClick={()=>{q.reload();sub.reload()}}/>}>
      <State {...q} retry={q.reload}/>
      {q.data&&<div className="panel pad stack">
        <strong>{sub.error||'订阅 · '+(sub.data?.status||'查询中')}</strong>
        {hints.map((hint,i)=><small key={i} className="danger-text">{hint}</small>)}
        {q.data.errors?.map((e:Item)=><p key={e.path} className="danger-text">{e.path} · {e.error}</p>)}
      </div>}
    </Section>
    {rows.map(({path:file,index,r,active,origin,warnings})=><details className="panel pad" key={file+index}>
      <summary>{join(origin,r.URIs?.join(', '),r.Suites?.join(', '),warnings.length?'⚠':'',active?'已启用':'已禁用')}</summary>
      <div className="stack">
        <Facts data={{文件:file,序号:index+1,类型:r.Types?.join(', '),来源:origin,地址:r.URIs?.join(', '),套件:r.Suites?.join(', '),
          组件:r.Components?.join(', '),选项:r.Options?.map((o:Item)=>o.Key+'='+o.Values?.join(',')).join(' '),注释:r.Comment}}/>
        {warnings.map((w:Item,i:number)=><small key={i} className="danger-text">{join(w.property,w.message)}</small>)}
        <Button onClick={()=>void run({title:(active?'禁用':'启用')+'软件源',detail:join(file,r.URIs?.join(', '),r.Components?.join(', ')),path,
          params:{digest,path:file,index,enabled:!active},danger:true,after:q.reload})}>{active?'禁用':'启用'}</Button>
      </div>
    </details>)}
    <Section title="标准软件源"><Group>
      {standard.map(s=><Row key={s.handle} title={s.name} sub={s.description||desc[s.handle]||join(s.handle,/enterprise/.test(s.handle)?desc.enterprise:/test/.test(s.handle)?desc.test:desc['no-subscription'])}
        end={s.status==null?'添加':<Status value={flag(s.status)?'enabled':'disabled'}/>}
        onClick={s.status==null?()=>void run({title:'添加软件源',detail:s.name,path,method:'PUT',params:{handle:s.handle,digest},danger:true,after:q.reload}):undefined}/>)}
    </Group></Section>
  </div>
}

const results:Record<string,string>={ok:'成功',error:'失败',interrupted:'中断',running:'运行中',unknown:'中断或仍在运行'}
const result=(t:Item)=>t.error?'error':t['end-time']?'ok':t.running==null?'unknown':flag(t.running)?'running':'interrupted'
const elapsed=(t:Item)=>t['end-time']&&t['end-time']>=t['start-time']?duration(t['end-time']-t['start-time']):null
function History({path}:{path:string}){
  const [since,start]=useState(''),[until,end]=useState(''),[status,filter]=useState(''),[search,find]=useState(''),[major,only]=useState(false)
  const q=useQuery<Item[]>(path+'/history',{since:since?Date.parse(since+'T00:00:00')/1000:undefined,until:until?Date.parse(until+'T23:59:59')/1000:undefined})
  const [selected,select]=useState<Item>()
  const rows=(q.data??[]).filter(t=>(!status||status===result(t))&&(!major||majorReleases(t.packages??[]).length)&&
    join(t['command-line'],t['requested-by'],t.comment,(t.packages??[]).map((p:Item)=>p.package)).toLowerCase().includes(search.trim().toLowerCase()))
  return <>
    <div className="infra-log-tools"><input type="search" aria-label="搜索 APT 历史" placeholder="软件包、命令或用户" value={search} onChange={e=>find(e.target.value)}/>
      <Button icon={RefreshCw} aria-label="刷新历史" onClick={q.reload}/></div>
    <details className="panel pad"><summary>{join('筛选',results[status],since,until,major?'主版本升级':'')}</summary><div className="stack">
      <Field label="结果"><select value={status} onChange={e=>filter(e.target.value)}><option value="">全部</option>
        {Object.entries(results).map(([key,v])=><option key={key} value={key}>{v}</option>)}</select></Field>
      <Field label="开始日期"><input type="date" value={since} max={until} onChange={e=>start(e.target.value)}/></Field>
      <Field label="结束日期"><input type="date" value={until} min={since} onChange={e=>end(e.target.value)}/></Field>
      <label className="actions"><input type="checkbox" checked={major} onChange={e=>only(e.target.checked)}/>仅 Debian 或 Ceph 主版本变更</label>
      <Button onClick={()=>{start('');end('');filter('');only(false);find('')}}>重置</Button>
    </div></details>
    <State {...q} retry={q.reload} empty={!rows.length}/>
    <Group>{rows.map((t,i)=><Row key={i} title={timestamp(t['start-time'])} end={results[result(t)]}
      sub={join(elapsed(t),majorReleases(t.packages??[]).join(', '),t['command-line'])} onClick={()=>select(t)}/>)}</Group>
    {selected&&<Transaction path={path} item={selected} close={()=>select(undefined)}/>}
  </>
}

function Transaction({path,item:t,close}:{path:string,item:Item,close:()=>void}){
  const [view,show]=useState('packages'),[pkg,choose]=useState<Item>()
  const changes:Item[]=t.packages??[]
  const params={'start-time':t['start-time'],'start-index':t['start-index']}
  const terminal=useQuery<string>(view==='terminal'?path+'/termlog':'',{...params,format:'plain'})
  const counts=new Map<string,number>()
  for(const p of changes)counts.set(p.action,(counts.get(p.action)??0)+1)
  return <Sheet title={timestamp(t['start-time'])} onClose={close}><div className="stack">
    <Facts data={{结果:join(results[result(t)],t.error),持续:elapsed(t),命令:t['command-line'],请求人:join(t['requested-by'],t['requested-by-uid']),
      备注:t.comment,变更:Array.from(counts,([k,v])=>(actions[k]||k)+' '+v).join('、')}}/>
    <Selector labels={{packages:'软件包',logs:'变更日志',terminal:'终端输出'}} value={view} onChange={show}/>
    {view==='packages'&&<>
      <CopyText text={changesText(changes)}/>
      <Group>{changes.map((p,i)=><Row key={i} title={join(p.package,p.arch)} sub={join([p['old-version'],p['new-version']].filter(Boolean).join(' → '),flag(p.automatic)?'自动安装':'')}
        end={actions[p.action]||p.action} onClick={()=>choose(p)}/>)}</Group>
    </>}
    {view==='logs'&&<GroupedLogs path={path+'/transaction-changelogs'} params={params}/>}
    {view==='terminal'&&<><State {...terminal} retry={terminal.reload} empty={!terminal.data}/><pre className="infra-log">{terminal.data}</pre></>}
    {pkg&&<PackageLog path={path} item={pkg} close={()=>choose(undefined)}/>}
  </div></Sheet>
}

function Entries({items}:{items:Item[]}){
  return <>{items.map((item,i)=><div key={i}>
    <strong>{join(item.package,item.version)}</strong>
    <small>{join(item.date,item.maintainer,item.distributions,item.urgency)}</small>
    <pre className="infra-log">{item.changes}</pre>
  </div>)}</>
}
function GroupedLogs({path,params}:{path:string,params?:Params}){
  const q=useQuery<Item[]>(path,params)
  const [expanded,toggle]=useState(false)
  return <div className="stack">
    <State {...q} empty={!q.data?.length} retry={q.reload}/>
    {!!q.data?.length&&<Button onClick={()=>toggle(!expanded)}>{expanded?'全部折叠':'全部展开'}</Button>}
    {q.data?.map((p,i)=><details key={i} open={expanded} className="panel pad">
      <summary>{p.source||p.packages?.map((b:Item)=>b.package).join('、')}</summary>
      {p.error&&<small className="danger-text">{p.error}</small>}
      {flag(p['unlisted-version'])&&<small>未找到对应版本，以下为最新可用条目。</small>}
      <Entries items={p.entries??[]}/>
    </details>)}
  </div>
}
function PackageLog({path,item:p,close}:{path:string,item:Item,close:()=>void}){
  const down=p.action==='downgrade'
  const [from,start]=useState<string>(p.action==='reinstall'?'':p[down?'new-version':'old-version']??'')
  const [to,end]=useState<string>(p[down?'old-version':'new-version']??'')
  const [params,apply]=useState({name:p.package,'since-version':from||undefined,'to-version':to||undefined})
  const q=useQuery<Item[]>(path+'/installed-changelog',params)
  return <Sheet title={p.package} onClose={close}><div className="stack">
    <Field label="起始版本（不含）"><input value={from} onChange={e=>start(e.target.value)}/></Field>
    <Field label="截止版本"><input value={to} onChange={e=>end(e.target.value)}/></Field>
    <Button onClick={()=>apply({name:p.package,'since-version':from||undefined,'to-version':to||undefined})}>查看变更</Button>
    <State {...q} retry={q.reload} empty={!q.data?.length}/>
    <Entries items={q.data??[]}/>
  </div></Sheet>
}
