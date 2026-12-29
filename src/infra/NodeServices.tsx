import {useState} from 'react'
import {FileText,RefreshCw} from 'lucide-react'
import {api,enc,useApp,useQuery} from '../core'
import {Button,Facts,Group,Row,Section,Sheet,State,Status} from '../ui'
import {join} from './shared'
import {serviceControls,type Service} from './nodeOps'
import {Journal} from './NodeJournal'

export function Services({base}:{base:string}){
  const path=base+'/services'
  const q=useQuery<Service[]>(path,undefined,5000)
  const [installed,restrict]=useState(true)
  const [search,find]=useState('')
  const [selected,select]=useState('')
  const current=q.data?.find(s=>s.service===selected)
  const rows=q.data?.filter(s=>(!installed||s['unit-state']!=='not-found')&&
    join(s.name,s.service,s.desc).toLowerCase().includes(search.trim().toLowerCase()))
  return <Section title="系统服务" action={<Button variant="plain" icon={RefreshCw} aria-label="刷新服务" onClick={q.reload}/>}>
    <div className="stack">
      <input type="search" value={search} onChange={e=>find(e.target.value)} placeholder="搜索服务" aria-label="搜索服务"/>
      <label className="actions"><input type="checkbox" checked={installed} onChange={e=>restrict(e.target.checked)}/>仅看已安装</label>
      <State loading={!q.data&&q.loading} empty={!rows?.length} error={q.error} retry={q.reload}/>
      {!!rows?.length&&<Group>{rows.map(s=><Row key={s.service} title={s.name||s.service} sub={s.desc}
        end={serviceControls(s).unavailable||<Status value={s.state}/>} onClick={()=>select(s.service)}/>)}</Group>}
    </div>
    {current&&<ServiceInfo base={base} service={current} close={()=>select('')} reload={q.reload} stale={!!q.error}/>}
  </Section>
}

function ServiceInfo({base,service:s,close,reload,stale}:{
  base:string,service:Service,close:()=>void,reload:()=>void,stale:boolean
}){
  const {run}=useApp()
  const [log,toggle]=useState(false)
  const controls=serviceControls(s)
  const target=base+'/services/'+enc(s.service)
  function act(cmd:'reload'|'start'|'stop',title:string){
    if(!controls[cmd])return
    const detail=cmd==='reload'?'服务不支持热重载时，系统会尝试重启，管理连接可能短暂中断。':
      cmd==='stop'?'依赖此服务的任务或管理连接可能中断。':s.desc
    void run({title:title+' '+s.service,path:target+'/'+cmd,danger:cmd!=='start',detail,
      preflight:async()=>{
        const fresh=await api<Service>(target+'/state')
        if(!serviceControls({...fresh,service:s.service})[cmd]){
          reload()
          throw new Error('服务状态已变化，请返回详情复核。')
        }
      },
      after:()=>{close();reload()}
    })
  }
  return <Sheet title={s.name||s.service} onClose={close}>
    <div className="stack">
      <Facts data={{单元:s.service,说明:s.desc,运行状态:<Status value={s.state}/>,活动状态:s['active-state'],单元状态:s['unit-state']}}/>
      <div className="actions infra-actions">
        {s.state==='running'?<>
          <Button variant="primary" disabled={stale||!controls.reload} onClick={()=>act('reload','重载')}>重载</Button>
          {!controls.essential&&<Button variant="danger" disabled={stale||!controls.stop} onClick={()=>act('stop','停止')}>停止</Button>}
        </>:<Button variant="primary" disabled={stale||!controls.start} onClick={()=>act('start','启动')}>启动</Button>}
      </div>
      {stale?<small className="danger-text">状态更新失败，请刷新服务列表。</small>:controls.unavailable?
        <small>{controls.unavailable}，无法启动</small>:controls.essential&&<small>核心管理服务，禁止停止</small>}
      <Button icon={FileText} onClick={()=>toggle(!log)}>{log?'收起':'查看'}日志</Button>
      {log&&<Journal base={base} unit={s.service}/>}
    </div>
  </Sheet>
}
