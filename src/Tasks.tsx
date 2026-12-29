import {useEffect, useState} from 'react'
import {CircleCheck, CircleX, Clock3, RefreshCw, Square} from 'lucide-react'
import {clock, duration, enc, taskNode, timestamp, useApp, useQuery} from './core'
import {Button, Facts, Group, Row, Section, State, Status, Tabs} from './ui'

const names:Record<string,string>={vzdump:'备份',qmstart:'启动虚拟机',vzstart:'启动容器',qmshutdown:'关闭虚拟机',vzshutdown:'关闭容器',qmstop:'强制停止虚拟机',vzstop:'强制停止容器',vncproxy:'VNC 控制台',vncshell:'终端',qmsnapshot:'创建虚拟机快照',vzsnapshot:'创建容器快照',qmmigrate:'迁移虚拟机',vzmigrate:'迁移容器',qmcreate:'创建虚拟机',vzcreate:'创建容器',qmclone:'克隆虚拟机',qmreboot:'重启虚拟机',vzreboot:'重启容器',qmrestore:'恢复虚拟机',vzrestore:'恢复容器',aptupdate:'更新软件包列表'}
export function TaskList({short=false}:{short?:boolean}){
  const {resources,open}=useApp()
  const [node,setNode]=useState(''),[state,filter]=useState('all'),[limit,more]=useState(50),[search,find]=useState('')
  const query=useQuery<any[]>(node?'/nodes/'+enc(node)+'/tasks':'/cluster/tasks',node?{source:'all',limit}:undefined,short?30000:10000)
  const tasks=(query.data??[]).filter(t=>(state==='all'||(state==='active'?!t.endtime:state==='fail'?t.endtime&&t.status!=='OK':t.status==='OK'))&&[t.type,t.node,t.id,t.user,t.status,names[t.type]].join(' ').toLowerCase().includes(search.toLowerCase()))
    .sort((a,b)=>b.starttime-a.starttime).slice(0,short?3:limit)
  return <div className="stack">
    {!short&&<>
      <div className="search-line"><select aria-label="任务节点" value={node} onChange={e=>{setNode(e.target.value);more(50)}}><option value="">集群最近任务</option>{resources.filter(r=>r.type==='node').map(r=><option key={r.id}>{r.node}</option>)}</select>
        <Button icon={RefreshCw} aria-label="刷新任务" onClick={query.reload}/></div>
      <input type="search" placeholder="操作、ID、用户或结果" aria-label="搜索任务" value={search} onChange={e=>find(e.target.value)}/>
      <Tabs items={[{value:'all',label:'全部'},{value:'active',label:'进行中'},{value:'ok',label:'成功'},{value:'fail',label:'异常'}]} value={state} onChange={filter}/>
    </>}
    {!!tasks.length&&<Group>{tasks.map(t=><Row key={t.upid} icon={!t.endtime?Clock3:t.status==='OK'?CircleCheck:CircleX}
      title={(names[t.type]||t.type||'任务')+(t.id?' · '+t.id:'')} sub={[t.node||taskNode(t.upid),short?clock(t.starttime*1000):timestamp(t.starttime),!short&&t.user].filter(Boolean).join(' · ')}
      end={<Status value={!t.endtime?'running':t.status==='OK'?'OK':String(t.status).startsWith('WARNINGS')?'warning':'ERROR'}/>}
      onClick={()=>open({kind:'task',node:t.node||taskNode(t.upid),upid:t.upid})}/> )}</Group>}
    <State loading={!query.data&&query.loading} error={query.error} empty={!tasks.length} retry={query.reload}/>
    {!short&&(query.data?.length??0)>=limit&&<Button onClick={()=>more(limit+50)}>加载更多</Button>}
  </div>
}

export function TaskDetail({node,upid}:{node:string,upid:string}){
  const {run,refresh}=useApp()
  const base='/nodes/'+enc(node)+'/tasks/'+enc(upid)
  const [finished,stop]=useState(false),[limit,more]=useState(500)
  const status=useQuery(base+'/status',undefined,finished?0:2500)
  const logs=useQuery<any[]>(base+'/log',{limit},finished?0:3000)
  const s=status.data
  useEffect(()=>{if(s?.status==='stopped'&&!finished){stop(true);refresh()}},[s?.status,finished,refresh])
  return <div className="stack">
    {s&&<Facts data={{操作:names[s.type]||s.type,节点:node,用户:s.user,状态:finished?s.exitstatus:<Status value={s.status}/>,开始时间:timestamp(s.starttime),耗时:duration((s.endtime??Date.now()/1000)-s.starttime)}}/>}
    <State loading={!s&&status.loading} error={status.error} retry={status.reload}/>
    {s?.status==='running'&&<Button icon={Square} variant="danger" onClick={()=>void run({title:'停止任务',detail:upid,danger:true,method:'DELETE',path:base,after:status.reload})}>停止任务</Button>}
    <Section title="任务日志" action={<Button variant="plain" icon={RefreshCw} onClick={logs.reload} aria-label="刷新日志"/>}>
      {logs.data?.length?<pre className="log">{logs.data.map(t=>t.t).join('\n')}</pre>:<State {...logs} retry={logs.reload} empty/>}
      {(logs.data?.length??0)>=limit&&<Button onClick={()=>more(limit+1000)}>加载更多日志</Button>}
    </Section>
    <small>{upid}</small>
  </div>
}
