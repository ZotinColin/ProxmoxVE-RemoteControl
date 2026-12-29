import {useState} from 'react'
import {RefreshCw} from 'lucide-react'
import {api,useApp,useCapabilities,useQuery} from '../core'
import {Button,Facts,Field,Sheet,State} from '../ui'
import {join,type Item} from '../infra/shared'
import {cephPath,clusterPath,restartBlocks,restartPlan} from './model'

type Props={node:string,kind:string,reload:()=>void}
export function Rolling(props:Props){
  const [visible,show]=useState(false)
  const {can}=useCapabilities()
  if(!can('/','Sys.Modify')&&!(props.kind==='osd'&&can('/nodes/'+props.node,'Sys.Modify')))return null
  return <>
    <Button onClick={()=>show(true)} variant="plain">滚动重启</Button>
    {visible&&<Plan {...props} close={()=>show(false)}/>}
  </>
}

function Plan({kind,node,close,reload}:Props&{close:()=>void}){
  const {run,resources}=useApp()
  const {can}=useCapabilities()
  const [host,select]=useState(kind==='osd'?node:'')
  const [oldOnly,limit]=useState(false)
  const [override,setOverride]=useState('')
  const status=useQuery<Item>(clusterPath+'/status')
  const metadata=useQuery<Item>(clusterPath+'/metadata',{scope:'all'})
  const path=(host?cephPath(host):clusterPath)+'/restart-bulk'
  const {checks,fatal,signature}=restartBlocks(status.data,kind)
  const targets=restartPlan(metadata.data,kind,host,oldOnly)
  const affected=targets.map(d=>join(d.name||kind+'.'+d.id,d.host||d.hostname))
  const serviceNames=kind==='osd'?affected:Object.keys(metadata.data?.[kind]||{}).map(id=>id.split('@'))
    .sort(([a,hostA],[b,hostB])=>(hostA||'').localeCompare(hostB||'')||a.localeCompare(b))
    .map(([name,host],i)=>(i+1)+'. '+join(host,kind+'.'+name))
  const forceable=!!checks.length&&!fatal
  const force=forceable&&override===signature
  const known=!!metadata.data?.[kind]
  const ready=!!status.data?.health&&!status.error&&!status.loading&&!metadata.loading&&!fatal&&(!checks.length||force)&&(!known||targets.length>0)
  const detail=join(host||'整个集群',known?targets.length+' 个 '+kind.toUpperCase():'数量由节点核对',oldOnly&&kind==='osd'?'仅版本不一致的 OSD':'')
  function execute(dry:boolean){
    void run({title:(dry?'预演':'滚动重启')+' '+kind.toUpperCase(),path,
      params:{'service-type':kind,'only-outdated':oldOnly?true:undefined,force:force||undefined,'dry-run':dry||undefined},
      danger:!dry,detail:[detail,force?'已确认忽略下方警告。':'',...checks.map(([k,c])=>c.summary?.message||k),dry?'仅生成计划，不重启服务。':'服务将依次中断。'].filter(Boolean).join('\n'),
      preflight:async()=>{
        const current=await api<Item>(clusterPath+'/status')
        if(!current.health||restartBlocks(current,kind).signature!==signature){
          status.reload()
          throw new Error('集群健康检查已变化，请重新审阅重启计划。')
        }
      },after:()=>{close();reload()}})
  }
  return <Sheet title={kind.toUpperCase()+' 滚动重启'} onClose={close}>
    <div className="stack">
      {kind==='osd'&&<>
        <Field label="重启范围"><select value={host} onChange={e=>select(e.target.value)}>
          {can('/','Sys.Modify')&&<option value="">整个集群</option>}
          {resources.filter(r=>r.type==='node'&&r.status==='online'&&can('/nodes/'+r.node,'Sys.Modify')).map(r=><option key={r.node}>{r.node}</option>)}
        </select></Field>
        <label className="guest-check"><input type="checkbox" checked={oldOnly} onChange={e=>limit(e.target.checked)}/>仅重启版本与本机不一致的 OSD</label>
      </>}
      <State loading={metadata.loading||status.loading} error={status.error||metadata.error} retry={()=>{status.reload();metadata.reload()}}/>
      <Facts data={{范围:host||'整个集群',涉及服务:known?targets.length:'按实际状态确定',...(known?{预计耗时:Math.max(0,targets.length*2)+' 分钟'}:{})}}/>
      <small>每个服务约 2 分钟，实际取决于数据恢复速度。Ceph 确认可安全停止后才会逐个重启。</small>
      {known&&<details><summary>受影响服务</summary><pre className="guest-pre">{serviceNames.join('\n')||'没有符合条件的服务'}</pre></details>}
      {checks.map(([k,c])=><div className="danger-text" key={k}>{join(k,c.summary?.message,c.severity)}</div>)}
      {fatal?<strong className="danger-text">存在阻塞重启的严重故障，请先恢复集群。</strong>:forceable&&
        <label className="guest-check"><input type="checkbox" checked={force} onChange={e=>setOverride(e.target.checked?signature:'')}/>已评估风险，忽略以上警告并继续</label>}
      <div className="actions">
        <Button icon={RefreshCw} onClick={()=>{metadata.reload();status.reload()}}>重新检查</Button>
        <Button disabled={!ready} onClick={()=>execute(true)}>任务预演</Button>
        <Button disabled={!ready} variant="danger" onClick={()=>execute(false)}>滚动重启</Button>
      </div>
    </div>
  </Sheet>
}
