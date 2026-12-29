import {useId,useMemo,useState} from 'react'
import {ListFilter,RefreshCw} from 'lucide-react'
import {useApp,useQuery,type Params} from '../core'
import {Button,Field,Sheet,State} from '../ui'
import {join,Log,type Item} from './shared'
import {journalEntries,priorities} from './nodeOps'

type Filters={unit:string,identifier:string,priority:string,kernel:boolean,since:string,until:string}
const defaults:Filters={unit:'',identifier:'',priority:'',kernel:false,since:'',until:''}

export function Journal({base,unit}:{base:string,unit?:string}){
  const {demo}=useApp()
  const [legacy,showText]=useState(false)
  const [filters,edit]=useState(false)
  const [search,find]=useState('')
  const [values,apply]=useState(defaults)
  const [cursors,page]=useState<string[]>([])
  const {since,until,priority,kernel,identifier}=values
  const selected=unit||values.unit
  const ranged=!!(since&&until)
  const params:Params={structured:1,priority:priority||undefined,
    ...kernel?{kernel:1}:{service:identifier||undefined,unit:selected||undefined},
    ...ranged?{since:Date.parse(since)/1000,until:Date.parse(until)/1000+59}:
      {lastentries:150,endcursor:cursors.at(-1)}}
  const path=base+'/journal'
  const q=useQuery<(Item|string)[]>(demo||legacy?'':path,params,ranged||cursors.length?0:5000)
  const {lines,older}=useMemo(()=>journalEntries(q.data??[]),[q.data])
  if(demo||legacy)return <>
    {!demo&&<Button onClick={()=>showText(false)}>切换到结构化日志</Button>}
    <Log path={base+'/syslog'} service={unit}/>
  </>
  const rows=lines.filter(v=>v.text.toLowerCase().includes(search.trim().toLowerCase()))
  function update(v:Filters){page([]);apply(v);edit(false)}
  const summary=join(kernel?'内核':join(selected,identifier),priority&&priorities[+priority]+'及以上',
    ranged?since.replace('T',' ')+' 至 '+until.replace('T',' '):null)
  return <div className="stack">
    <div className="infra-log-tools">
      <input type="search" aria-label="过滤当前日志" placeholder="过滤当前日志" value={search} onChange={e=>find(e.target.value)}/>
      <Button icon={ListFilter} aria-label="筛选日志" onClick={()=>edit(true)}/>
      <Button icon={RefreshCw} aria-label="刷新日志" onClick={q.reload}/>
    </div>
    <div className="between">
      <small>{join(cursors.length?'历史记录':ranged?'指定时段':'实时 · 最新在前',summary)}</small>
      {cursors.length>0?<Button variant="plain" onClick={()=>page([])}>回到最新</Button>:
        values!==defaults&&<Button variant="plain" onClick={()=>update(defaults)}>重置</Button>}
    </div>
    <State loading={!q.data&&q.loading} error={q.error} empty={!rows.length} retry={q.reload}/>
    {q.error&&<Button onClick={()=>showText(true)}>查看兼容版系统日志</Button>}
    {!!rows.length&&<pre className="infra-log panel pad">{rows.map((line,i)=>
      <span key={i} style={{color:line.reboot?'var(--accent)':line.priority!=null&&line.priority<=3?'var(--danger)':undefined}}>{line.text}{'\n\n'}</span>)}</pre>}
    {!ranged&&<div className="actions infra-actions">
      {cursors.length>0&&<Button onClick={()=>page(cursors.slice(0,-1))}>较新记录</Button>}
      {older&&lines.length>0&&older!==cursors.at(-1)&&<Button onClick={()=>page([...cursors,older])}>更早记录</Button>}
    </div>}
    {filters&&<JournalFilters path={path} filters={values} unit={unit} close={()=>edit(false)} apply={update}/>}
  </div>
}

function JournalFilters({path,filters,unit,close,apply}:{
  path:string,filters:Filters,unit?:string,close:()=>void,apply:(f:Filters)=>void
}){
  const id=useId()
  const [f,set]=useState(filters)
  const q=useQuery<Item[]>(path,{structured:1,units:1,identifiers:1,lastentries:1})
  const {units,ids}=journalEntries(q.data??[])
  return <Sheet title="筛选日志" onClose={close} footer={<>
    <Button onClick={()=>apply(defaults)}>重置</Button>
    <Button form={id} type="submit" variant="primary">查看日志</Button>
  </>}>
    <form className="stack" id={id} onSubmit={e=>{e.preventDefault();apply(f)}}>
      <Field label="最低严重级别">
        <select value={f.priority} onChange={e=>set({...f,priority:e.target.value})}>
          <option value="">全部</option>{priorities.map((p,i)=><option key={p} value={i}>{p}</option>)}
        </select>
      </Field>
      {!unit&&<label className="actions"><input type="checkbox" checked={f.kernel} onChange={e=>set({...f,kernel:e.target.checked})}/>仅查看内核消息</label>}
      {!f.kernel&&<>
        {!unit&&<Field label="systemd 单元">
          <input list={id+'u'} maxLength={256} value={f.unit} onChange={e=>set({...f,unit:e.target.value})} placeholder="全部单元"/>
          <datalist id={id+'u'}>{units.map(u=><option key={u} value={u}/>)}</datalist>
        </Field>}
        <Field label="日志标识符">
          <input list={id+'i'} maxLength={128} value={f.identifier} onChange={e=>set({...f,identifier:e.target.value})} placeholder="例如 pve*"/>
          <datalist id={id+'i'}>{ids.map(v=><option key={v} value={v}/>)}</datalist>
        </Field>
      </>}
      <Field label="开始时间" hint="使用本机时间，留空查看最新记录">
        <input type="datetime-local" max={f.until||undefined} value={f.since} required={!!f.until} onChange={e=>set({...f,since:e.target.value})}/>
      </Field>
      <Field label="结束时间">
        <input type="datetime-local" min={f.since||undefined} value={f.until} required={!!f.since} onChange={e=>set({...f,until:e.target.value})}/>
      </Field>
    </form>
  </Sheet>
}
