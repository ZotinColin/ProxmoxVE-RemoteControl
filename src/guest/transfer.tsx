import {useState} from 'react'
import {api, resourcePath, useApp, useQuery, type Resource} from '../core'
import {Button, Field, Sheet, State} from '../ui'
import {diskContent, guestId, nodePath, NextId, NodeField, StorageField, submit, useNodes, useStorage, type Store} from './fields'
import {acceptsDisks, migrationPlan, type MigrationCaps, type Preconditions} from './preflight'

import {DiskStoreField,Pool,useDiskStores} from './FormParts'
type Props={resource:Resource,onClose:()=>void}
export function Clone({resource:r,onClose,template,snapshot}:Props&{template:boolean,snapshot?:string}) {
  const {run}=useApp()
  const [target,setTarget]=useState(r.node)
  const [full,setFull]=useState(true)
  const vm=r.type==='qemu'
  const {stores,error,reload}=useDiskStores(target,vm)
  const feature=useQuery<{hasFeature:boolean,nodes?:string[]}>(resourcePath(r)+'/feature',{feature:full?'copy':'clone',snapname:snapshot})
  const destinations=useNodes().filter(n=>!feature.data?.nodes||feature.data.nodes.includes(n))
  return <Sheet title={snapshot?'从快照克隆':'克隆 '+guestId(r)} onClose={onClose}>
    <form className="stack" onSubmit={submit(v=>{
      void run({title:'克隆到 '+target,detail:(snapshot||guestId(r))+' → '+v.vmid+' · '+v.name,
        path:resourcePath(r)+'/clone',params:{newid:v.vmid,[vm?'name':'hostname']:v.name||undefined,full,pool:v.pool||undefined,format:v.format||undefined,
          target:target===r.node?undefined:target,storage:v.storage||undefined,snapname:snapshot},preflight:async()=>{await api('/cluster/nextid','GET',{vmid:v.vmid})},after:onClose})
    })}>
      <div className="guest-pair"><Field label="目标节点"><select required value={target} onChange={e=>setTarget(e.target.value)}>{!destinations.includes(target)&&<option value={target} disabled>选择可用节点</option>}{destinations.map(n=><option key={n}>{n}</option>)}</select></Field><NextId/></div>
      <Field label={vm?'新名称':'新主机名'} hint={target!==r.node?'跨节点克隆需要共享存储':undefined}>
        <input name="name" autoCapitalize="none" maxLength={255}/>
      </Field>
      {template && <Field label="模式"><select value={+full} onChange={e=>setFull(e.target.value==='1')}>
        <option value="1">完整克隆</option><option value="0">链接克隆</option>
      </select></Field>}
      {full && <>
        <State error={error} retry={reload}/>
        <DiskStoreField key={target} vm={vm} node={target} stores={stores} optional="沿用原存储"/>
      </>}
      <Pool/><State {...feature} retry={feature.reload}/>
      {feature.data&&!feature.data.hasFeature&&<small>当前配置不支持此克隆模式。</small>}
      <Button type="submit" disabled={!feature.data?.hasFeature||!destinations.includes(target)} variant="primary">克隆</Button>
    </form>
  </Sheet>
}

export function Migrate({resource:r,onClose}:Props) {
  const nodes=useNodes(r.node)
  const [target,setTarget]=useState(nodes[0]||'')
  const [review,setReview]=useState(false)
  const selected=nodes.includes(target)
  return <Sheet title={(review?'迁移检查':'迁移')+' · '+guestId(r)} onClose={onClose}>
    {review&&selected?<MigrationReview key={r.status} resource={r} target={target} choose={()=>setReview(false)}/>:
      <div className="stack">
        <small>源节点 · {r.node}</small>
        {nodes.length?<NodeField node={target} onChange={setTarget} exclude={r.node}/>:<p className="muted">集群中没有其他在线节点</p>}
        <Button variant="primary" disabled={!selected} onClick={()=>setReview(true)}>检查迁移条件</Button>
      </div>}
  </Sheet>
}

function MigrationReview({resource:r,target,choose}:{resource:Resource,target:string,choose:()=>void}) {
  const {run,back,profile}=useApp()
  const [storage,setStorage]=useState('')
  const [check,setCheck]=useState(true)
  const [conntrack,setTrack]=useState(true)
  const [force,setForce]=useState(false)
  const path=resourcePath(r)+'/migrate'
  const test=useQuery<Preconditions>(path)
  const vm=r.type==='qemu',running=!!test.data?.running
  const capPath=nodePath(target)+'/capabilities/qemu/migration'
  const caps=useQuery<MigrationCaps>(running&&vm?capPath:'')
  const options={target,check,conntrack,force,storage,root:profile.user==='root@pam'&&!profile.token}
  const plan=test.data&&migrationPlan(r,test.data,caps.data,options)
  const storePath=nodePath(target)+'/storage'
  const stores=useQuery<Store[]>(plan?.chooseStorage?storePath:'',{content:'images'})
  const available=stores.data?.filter(s=>s.active!==0&&acceptsDisks(s.content,plan?.disks||[]))||[]
  const busy=test.loading||caps.loading||stores.loading
  const invalid=plan?.chooseStorage&&storage&&!available.some(s=>s.storage===storage)
  const submitPlan=()=>{
    if(!plan||plan.errors.length||busy||test.error||invalid)return
    void run({
      title:plan.mode+' '+guestId(r),path,params:plan.params,after:back,
      danger:!!(force||!check||running&&!vm),
      detail:[r.node+' → '+target,plan.params.targetstorage&&'目标存储 · '+storage,...plan.warnings].filter(Boolean).join('\n'),
      preflight:async()=>{
        const latest=await api<Preconditions>(path)
        const capability=plan.params['with-conntrack-state']?await api<MigrationCaps>(capPath):caps.data
        const fresh=migrationPlan(r,latest,capability,options)
        if(fresh.errors.length) throw new Error(fresh.errors.join('\n'))
        const summary=(p:typeof fresh)=>JSON.stringify([p.params,p.mode,[...p.warnings].sort(),[...p.volumes].sort()])
        if(summary(fresh)!==summary(plan))throw new Error('迁移条件已变化，请返回重新检查。')
        if(plan.params.targetstorage) {
          const choices=await api<Store[]>(storePath,'GET',{content:'images'})
          if(!choices.some(s=>s.storage===storage&&s.active!==0&&acceptsDisks(s.content,fresh.disks)))throw new Error('目标存储已不可用。')
        }
      }
    })
  }
  return <div className="stack">
    <div className="between"><strong>{r.node} → {target}</strong><Button variant="plain" onClick={choose}>更换节点</Button></div>
    <State loading={busy} error={test.error} retry={test.reload}/>
    {plan&&!busy&&!test.error&&<>
      <div className="guest-summary">
        <strong>{plan.mode}</strong>
        {plan.volumes.map(vol=><small key={vol}>{vol}</small>)}
      </div>
      {plan.chooseStorage&&<>
        <State error={stores.error} retry={stores.reload}/>
        <StorageField label="目标存储" value={storage} onChange={setStorage} stores={available} optional="沿用源存储布局"/>
      </>}
      {plan.canForce&&<label className="guest-check"><input type="checkbox" checked={force} onChange={e=>setForce(e.target.checked)}/>跳过本地设备检查</label>}
      {plan.canTrack&&<label className="guest-check"><input type="checkbox" checked={conntrack} onChange={e=>setTrack(e.target.checked)}/>迁移连接跟踪状态</label>}
      <label className="guest-check"><input type="checkbox" checked={check} onChange={e=>setCheck(e.target.checked)}/>检查目标节点的配置兼容性</label>
      <div className="guest-checks" aria-live="polite">
        {plan.errors.map(message=><div key={message} className="danger-text">{message}</div>)}
        {plan.warnings.map(message=><div key={message}>{message}</div>)}
      </div>
      <Button variant="primary" disabled={!!plan.errors.length||!!invalid} onClick={submitPlan}>{plan.mode}</Button>
    </>}
  </div>
}
