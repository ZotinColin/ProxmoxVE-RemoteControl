import {useState} from 'react'
import {api,resourcePath,timestamp,useApp,useQuery,type Resource} from '../core'
import {Button,Field,Group,Row,Sheet,State} from '../ui'
import {periods,planKey,prunePlan,type Preview} from './prune'

export function Prune({resource,type,vmid,after,close}:{resource:Resource,type:string,vmid:number,after:()=>void,close:()=>void}){
  const [values,edit]=useState<Record<string,number>>({})
  const [limits,preview]=useState<Record<string,number>>()
  const policy=Object.keys(periods).filter(k=>limits?.[k]).map(k=>'keep-'+k+'='+limits![k]).join(',')
  const params={type,vmid,'prune-backups':policy}
  const path=resourcePath(resource)+'/prunebackups'
  const q=useQuery<Preview[]>(policy?path:'',params)
  const rows=prunePlan(q.data||[],limits||{})
  const count=rows.filter(v=>v.mark==='remove').length
  const {run}=useApp()
  function submit(){
    void run({title:'清理 '+count+' 份备份',path,params,method:'DELETE',danger:true,verify:String(vmid),after,
      detail:resource.storage+' · '+type.toUpperCase()+' '+vmid+'\n'+policy,
      preflight:async()=>{
        if(planKey(await api<Preview[]>(path,'GET',params))!==planKey(rows)){
          q.reload();throw Error('清理范围已变化，请返回核对新预览。')
        }
      }})
  }
  return <Sheet title={'清理备份 · '+type.toUpperCase()+' '+vmid} onClose={close} footer={limits?<><Button onClick={()=>preview(undefined)}>修改策略</Button>
    <Button variant="danger" disabled={!count||q.loading||!!q.error} onClick={submit}>删除 {count} 份</Button></>:
    <Button variant="primary" disabled={!Object.values(values).some(Boolean)||Object.values(values).some(n=>n<0||!Number.isInteger(n))} onClick={()=>preview(values)}>预览清理结果</Button>}>
    <div className="stack">
      <small>{resource.node} · {resource.storage}</small>
      {!limits?<><p>每个周期保留一份，填入要保留的周期数。留空跳过该规则。</p>
        <div className="retention">{Object.entries(periods).map(([k,t])=><Field key={k} label={t}><input inputMode="numeric" type="number" min="0" placeholder="—" value={values[k]||''} onChange={e=>edit({...values,[k]:+e.target.value})}/></Field>)}</div></>:
        <><State {...q} empty={!rows.length} retry={q.reload}/>
        <Group>{rows.map(v=><Row key={v.volid} title={timestamp(v.ctime)} sub={v.volid} danger={v.mark==='remove'} end={v.reason}/>)}</Group></>}
    </div>
  </Sheet>
}
