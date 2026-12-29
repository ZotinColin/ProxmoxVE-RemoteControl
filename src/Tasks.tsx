import {t as translate} from './locale'
import {useEffect, useRef, useState} from 'react'
import {CircleCheck, Download, SlidersHorizontal, CircleX, Clock3, RefreshCw, Square} from 'lucide-react'
import {api,native,usePreference,clock, duration, enc, taskNode, timestamp, useApp, useQuery} from './core'
import {Button, Facts, Field, Sheet, Group, Row, Section, State, Status, Tabs} from './ui'

const names:Record<string,string>={vzdump:'备份',qmstart:'启动虚拟机',vzstart:'启动容器',qmshutdown:'关闭虚拟机',vzshutdown:'关闭容器',qmstop:'强制停止虚拟机',vzstop:'强制停止容器',vncproxy:'VNC 控制台',vncshell:'终端',qmsnapshot:'创建虚拟机快照',vzsnapshot:'创建容器快照',qmmigrate:'迁移虚拟机',vzmigrate:'迁移容器',qmcreate:'创建虚拟机',vzcreate:'创建容器',qmclone:'克隆虚拟机',qmreboot:'重启虚拟机',vzreboot:'重启容器',qmrestore:'恢复虚拟机',vzrestore:'恢复容器',aptupdate:'更新软件包列表'}
const results={ok:'成功',warning:'警告',error:'错误',unknown:'未知'}
const empty={since:'',until:'',typefilter:'',userfilter:'',vmid:'',status:[] as string[]}
function TaskFilters({filters,apply,close}:{filters:typeof empty,apply:(v:typeof empty)=>void,close:()=>void}){
  const [data,change]=useState(filters)
  const invalid=!!(data.since&&data.until&&data.since>data.until)
  return <Sheet title="筛选节点任务" onClose={close} footer={<>
    <Button onClick={()=>{apply(empty);close()}}>清除筛选</Button>
    <Button variant="primary" disabled={invalid} onClick={()=>{apply(data);close()}}>查看结果</Button>
  </>}><div className="stack">
    <div className="guest-pair">{(['since','until'] as const).map(k=><Field key={k} label={k==='since'?'开始日期':'结束日期'}>
      <input type="date" value={data[k]} onChange={e=>change({...data,[k]:e.target.value})}/></Field>)}</div>
    {invalid&&<small className="danger-text">结束日期不能早于开始日期</small>}
    <Field label="操作"><input placeholder="选择或输入任务类型" list="task-types" value={data.typefilter} onChange={e=>change({...data,typefilter:e.target.value})}/></Field>
    <datalist id="task-types">{Object.entries(names).map(([v,label])=><option key={v} value={v}>{translate(label)}</option>)}</datalist>
    <div className="guest-pair">
      <Field label="实例 ID"><input inputMode="numeric" value={data.vmid} onChange={e=>change({...data,vmid:e.target.value.replace(/\D/g,'')})}/></Field>
      <Field label="操作用户"><input value={data.userfilter} placeholder="user@realm" autoCapitalize="none" onChange={e=>change({...data,userfilter:e.target.value})}/></Field>
    </div>
    <Section title="任务结果"><div className="guest-pair">{Object.entries(results).map(([v,l])=><label key={v} className="actions">
      <input type="checkbox" checked={data.status.includes(v)} onChange={e=>change({...data,status:e.target.checked?[...data.status,v]:data.status.filter(x=>x!==v)})}/>{translate(l)}</label>)}</div></Section>
  </div></Sheet>
}
export function ClusterLog(){
  const [term,filter]=useState('')
  const q=useQuery<any[]>('/cluster/log',{max:500},5000)
  const rows=(q.data||[]).filter(l=>JSON.stringify(l).toLowerCase().includes(term.toLowerCase()))
  return <div className="stack"><input placeholder="搜索用户、节点或事件" aria-label="搜索集群日志" type="search" value={term} onChange={e=>filter(e.target.value)}/>
    <State loading={q.loading&&!q.data} error={q.error} retry={q.reload} empty={!rows.length}/>
    <Group>{rows.map((v,i)=><Row key={i} danger={v.pri!=null&&+v.pri<=3} title={v.msg}
      sub={[timestamp(v.time),v.node,v.user||v.uid,v.tag,v.pid,v.pri!=null?'级别 '+v.pri:''].filter(Boolean).join(' · ')}/>)}</Group>
  </div>
}
export function Activity(){
  const [tab,select]=usePreference('tasks.view','tasks')
  return <div className="stack"><Tabs value={tab} onChange={select} items={[{value:'tasks',label:'任务记录'},{value:'log',label:'集群日志'}]}/>
    {tab==='tasks'?<TaskList/>:<ClusterLog/>}</div>
}
function TaskMeta({task,short}:{task:any,short:boolean}){
  const start=task.starttime*1000,end=task.endtime*1000
  const node=task.node||taskNode(task.upid)
  if(short)return <>{node} · {clock(start)}</>
  const sameDay=task.endtime&&new Date(start).toDateString()===new Date(end).toDateString()
  return <span className="task-meta">
    <span>{node}{task.user&&<span>{task.user}</span>}</span>
    <span>{timestamp(task.starttime)}{task.endtime?' – '+(sameDay?clock(end,true):timestamp(task.endtime)):''}</span>
  </span>
}
export function TaskList({short=false,host='',vmid}:{short?:boolean,host?:string,vmid?:number}){
  const {resources,open}=useApp()
  const [filters,edit]=useState({...empty,vmid:vmid?String(vmid):''}),[show,toggle]=useState(false)
  const count=Object.values(filters).filter(x=>x.length).length
  const [node,setNode]=useState(host),[state,filter]=useState('all'),[limit,more]=useState(50),[search,find]=useState('')
  const query=useQuery<any[]>(node?'/nodes/'+enc(node)+'/tasks':'/cluster/tasks',node?{source:state==='active'?'active':'all',limit,
    since:filters.since?Date.parse(filters.since+'T00:00:00')/1000:undefined,
    until:filters.until?Date.parse(filters.until+'T23:59:59')/1000:undefined,
    typefilter:filters.typefilter.trim()||undefined,userfilter:filters.userfilter.trim()||undefined,
    vmid:filters.vmid||undefined,statusfilter:filters.status.join(',')||undefined}:undefined,short?30000:10000)
  const tasks=(query.data??[]).filter(t=>(state==='all'||(state==='active'?!t.endtime:state==='fail'?t.endtime&&t.status!=='OK':t.status==='OK'))&&[t.type,t.node,t.id,t.user,t.status,names[t.type]].join(' ').toLowerCase().includes(search.toLowerCase()))
    .sort((a,b)=>b.starttime-a.starttime).slice(0,short?3:limit)
  return <div className="stack">
    {!short&&<>
      <div className="search-line"><select aria-label="任务节点" value={node} onChange={e=>{setNode(e.target.value);more(50)}}><option value="">{translate('集群最近任务')}</option>{resources.filter(r=>r.type==='node').map(r=><option key={r.id}>{r.node}</option>)}</select>
        <Button icon={RefreshCw} aria-label="刷新任务" onClick={query.reload}/></div>
      {show&&<TaskFilters filters={filters} apply={v=>{edit(v);more(50);filter('all')}} close={()=>toggle(false)}/>}
      <div className="search-line"><input type="search" placeholder={translate('操作、ID、用户或结果')} aria-label="搜索任务" value={search} onChange={e=>find(e.target.value)}/>
        {!!node&&<Button icon={SlidersHorizontal} aria-label="筛选任务" onClick={()=>toggle(true)}>{count||null}</Button>}
      </div>
      {!!node&&!!count&&<Button variant="plain" onClick={()=>edit(empty)}>清除 {count} 项条件</Button>}
      <Tabs items={[{value:'all',label:'全部'},{value:'active',label:'进行中'},{value:'ok',label:'成功'},{value:'fail',label:'异常'}]} value={state} onChange={filter}/>
    </>}
    {!!tasks.length&&<Group>{tasks.map(t=><Row key={t.upid} icon={!t.endtime?Clock3:t.status==='OK'?CircleCheck:CircleX}
      title={(translate(names[t.type]||t.type||'任务'))+(t.id?' · '+t.id:'')} sub={<TaskMeta task={t} short={short}/>}
      end={<Status value={!t.endtime?'running':t.status==='OK'?'OK':String(t.status).startsWith('WARNINGS')?'warning':'ERROR'}/>}
      onClick={()=>open({kind:'task',node:t.node||taskNode(t.upid),upid:t.upid})}/> )}</Group>}
    <State loading={!query.data&&query.loading} error={query.error} empty={!tasks.length} retry={query.reload}/>
    {!short&&(query.data?.length??0)>=limit&&<Button onClick={()=>more(limit+50)}>加载更多</Button>}
  </div>
}

export function TaskDetail({node,upid}:{node:string,upid:string}){
  const {run,refresh}=useApp()
  const base='/nodes/'+enc(node)+'/tasks/'+enc(upid)
  const [finished,stop]=useState(false)
  const [rows,append]=useState<string[]>([]),[error,fail]=useState(''),[revision,reload]=useState(0)
  const [follow,track]=useState(true),[saving,save]=useState(false)
  const log=useRef<HTMLPreElement>(null),offset=useRef(0)
  const status=useQuery(base+'/status',undefined,finished?0:2500)
  useEffect(()=>{
    let dead=false,timer=0
    async function load(){
      try{
        const batch=await api<{t:string,n:number}[]>(base+'/log','GET',{start:offset.current,limit:500})
        if(dead)return
        fail('')
        if(batch.length){
          offset.current+=batch.length
          append(v=>[...v,...batch.map(t=>t.t)].slice(-3000))
        }
        if(batch.length===500||!finished)timer=window.setTimeout(load,batch.length===500?30:2500)
      }catch(e){if(!dead)fail((e as Error).message)}
    }
    void load()
    return ()=>{dead=true;clearTimeout(timer)}
  },[finished,revision,base])
  useEffect(()=>{if(follow&&log.current)log.current.scrollTop=log.current.scrollHeight},[rows,follow])
  async function download(){
    save(true)
    try{await native('download',{path:base+'/log',params:{download:1},filename:'task-'+node+'-'+s.starttime+'.log'})}
    catch(e){fail((e as Error).message)}finally{save(false)}
  }
  const s=status.data
  useEffect(()=>{if(s?.status==='stopped'&&!finished){stop(true);refresh()}},[s?.status,finished,refresh])
  return <div className="stack">
    {s&&<Facts data={{操作:translate(names[s.type]||s.type),节点:node,任务ID:s.id,进程:s.pid,用户:s.user,令牌:s.tokenid??s.user?.split('!')[1],结束时间:timestamp(s.endtime),状态:finished?s.exitstatus:<Status value={s.status}/>,开始时间:timestamp(s.starttime),耗时:duration((s.endtime??Date.now()/1000)-s.starttime)}}/>}
    <State loading={!s&&status.loading} error={status.error} retry={status.reload}/>
    {s?.status==='running'&&<Button icon={Square} variant="danger" onClick={()=>void run({title:'停止任务',detail:upid,danger:true,method:'DELETE',path:base,after:status.reload})}>停止任务</Button>}
    <Section title="任务日志" action={<div className="actions">
      <Button variant="plain" icon={Download} disabled={!s||saving} onClick={download}>完整日志</Button>
      <Button variant="plain" icon={RefreshCw} onClick={()=>reload(n=>n+1)} aria-label="刷新日志"/></div>}>
      <label className="actions"><input type="checkbox" checked={follow} onChange={e=>track(e.target.checked)}/>跟随最新输出</label>
      <State error={error} empty={finished&&!rows.length} retry={()=>reload(n=>n+1)}/>
      {!!rows.length&&<pre className="log" ref={log} style={{maxHeight:'50dvh',overflow:'auto'}}>{rows.join('\n')}</pre>}
      {offset.current>rows.length&&<small>显示最近 {rows.length} 行</small>}
    </Section>
    <small>{upid}</small>
  </div>
}
