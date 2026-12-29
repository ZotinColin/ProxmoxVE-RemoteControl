import {useState} from 'react'
import {RefreshCw, Trash2} from 'lucide-react'
import {api, enc, useApp, useQuery} from '../core'
import {Button, Sheet, State} from '../ui'
import {flag, type Item} from './shared'

type Action={
  host:string,service:string,id:string|number,action:'stop'|'destroy',inUse?:boolean,after:()=>void
}

export function CephGuard(props:Action) {
  const [visible,show]=useState(false)
  const destroy=props.action==='destroy'
  return <>
    <Button variant={destroy?'danger':'soft'} icon={destroy?Trash2:undefined} onClick={()=>show(true)}>
      {destroy?'销毁 '+props.service.toUpperCase():'停止'}
    </Button>
    {visible&&<CheckAction {...props} close={()=>show(false)}/>}
  </>
}

function CheckAction({host,service,id,action,inUse,after,close}:Action&{close:()=>void}){
  const {run}=useApp()
  const [cleanup,setCleanup]=useState(true)
  const base='/nodes/'+enc(host)+'/ceph'
  const destroy=action==='destroy', osd=destroy&&service==='osd'
  const target=service+'.'+id, title=(destroy?'销毁 ':'停止 ')+target
  const safety=useQuery<{safe:boolean,status?:string}>(base+'/cmd-safety',{service,id,action})
  const flags=useQuery<Item[]>(osd?'/cluster/ceph/flags':'')
  const cluster=useQuery<Item>(osd?'/cluster/ceph/status':'')
  const loading=safety.loading||flags.loading||cluster.loading
  const error=safety.error||flags.error||cluster.error
  const ready=!loading&&!error&&safety.data?.safe!=null&&(!osd||!!(flags.data&&cluster.data?.pgmap))
  const safe=flag(safety.data?.safe)
  const restricted=flags.data?.filter(f=>flag(f.value)&&['norebalance','norecover','noout'].includes(f.name))
  const degraded=cluster.data?.pgmap?.degraded_objects
  const warnings=[
    !safe&&(safety.data?.status||'Ceph 未确认此次操作安全。'),
    restricted?.length&&'自动恢复受限 · '+restricted.map(f=>f.name).join('、'),
    degraded>0&&'存在 '+degraded+' 个降级对象，建议等副本恢复后再销毁。'
  ].filter(Boolean)
  const refresh=()=>{safety.reload();if(osd){flags.reload();cluster.reload()}}
  function execute(){
    void run({
      title,danger:true,after,verify:destroy?target:undefined,
      preflight:async()=>{
        const current=await api(base+'/cmd-safety','GET',{service,id,action})
        if(current?.safe==null||safe!==flag(current.safe)||(!safe&&current.status!==safety.data?.status)){
          refresh()
          throw new Error('Ceph 安全状态发生变化，请取消并查看最新结果。')
        }
      },
      detail:[host,...warnings,osd&&cleanup&&'同时清理底层逻辑卷及磁盘标记。',destroy?'此操作无法撤销。':'服务将中断。'].filter(Boolean).join('\n'),
      path:destroy?base+'/'+service+'/'+enc(id):base+'/stop',method:destroy?'DELETE':'POST',
      params:destroy?(osd?{cleanup}:undefined):{service:target},
    })
  }
  return <Sheet title={title} onClose={close} footer={<>
    <Button icon={RefreshCw} onClick={refresh} disabled={loading}>重新检查</Button>
    <Button variant="danger" disabled={!ready||(osd&&(inUse||!safe))} onClick={execute}>
      {destroy?'继续销毁':'继续停止'}
    </Button>
  </>}>
    <div className="stack">
      <strong>{host} · {target}</strong>
      <State loading={loading} error={error||(!ready?'未获得完整的 Ceph 检查结果。':'')}/>
      {osd&&inUse&&<div className="danger-text">请返回 OSD 详情标记为 out，等待数据迁移完成。</div>}
      {ready&&<>
        {safe&&<span>{safety.data?.status||'Ceph 安全检查通过'}</span>}
        {warnings.map((w,i)=><div role="alert" className="danger-text" key={i}>{w}</div>)}
        {osd&&!safe&&<span>请在副本完整后重新检查。</span>}
        {osd&&<label className="actions"><input type="checkbox" checked={cleanup} onChange={e=>setCleanup(e.target.checked)}/>清理底层逻辑卷及磁盘标记</label>}
      </>}
    </div>
  </Sheet>
}
