import {useState} from 'react'
import {resourcePath, useApp, type Resource} from '../core'
import {Button, Field, Sheet, State} from '../ui'
import {Check, diskContent, guestId, NextId, NodeField, StorageField, submit, useNodes, useStorage} from './fields'

type Props={resource:Resource,onClose:()=>void}
export function Clone({resource:r,onClose,template,snapshot}:Props&{template:boolean,snapshot?:string}) {
  const {run}=useApp()
  const [target,setTarget]=useState(r.node)
  const [full,setFull]=useState(true)
  const {stores,error,reload}=useStorage(target)
  const vm=r.type==='qemu'
  return <Sheet title={snapshot?'从快照克隆':'克隆 '+guestId(r)} onClose={onClose}>
    <form className="stack" onSubmit={submit(v=>{
      void run({title:'克隆到 '+target,detail:(snapshot||guestId(r))+' → '+v.vmid+' · '+v.name,
        path:resourcePath(r)+'/clone',params:{newid:v.vmid,[vm?'name':'hostname']:v.name,full,
          target:target===r.node?undefined:target,storage:v.storage||undefined,snapname:snapshot},after:onClose})
    })}>
      <div className="guest-pair"><NodeField node={target} onChange={setTarget}/><NextId/></div>
      <Field label={vm?'新名称':'新主机名'} hint={target!==r.node?'跨节点克隆需要共享存储':undefined}>
        <input name="name" required autoCapitalize="none" maxLength={255}/>
      </Field>
      {template && <Field label="模式"><select value={+full} onChange={e=>setFull(e.target.value==='1')}>
        <option value="1">完整克隆</option><option value="0">链接克隆</option>
      </select></Field>}
      {full && <>
        <State error={error} retry={reload}/>
        <StorageField key={target} label="目标存储" stores={stores(diskContent(vm))} optional="沿用原存储"/>
      </>}
      <Button type="submit" variant="primary">克隆</Button>
    </form>
  </Sheet>
}

export function Migrate({resource:r,onClose}:Props) {
  const {run,back}=useApp()
  const nodes=useNodes(r.node)
  const [target,setTarget]=useState(nodes[0]||'')
  const {stores,error,reload}=useStorage(target)
  const vm=r.type==='qemu'
  const active=r.status==='running'
  const stop=active&&!vm
  return <Sheet title="迁移" onClose={onClose}>
    {!nodes.length?<p className="muted">集群中没有其他在线节点</p>:<form className="stack" onSubmit={submit(v=>{
      void run({title:'迁移 '+guestId(r),detail:r.node+' → '+target+(stop?'，容器将停机并在目标节点重新启动。':''),
        path:resourcePath(r)+'/migrate',danger:stop,params:{
          target,[vm?'targetstorage':'target-storage']:v.storage||undefined,
          ...(active?(vm?{online:true,'with-local-disks':!!v.local}:{restart:true}):{})
        },after:back})
    })}>
      <NodeField node={target} onChange={setTarget} exclude={r.node}/>
      <State error={error} retry={reload}/>
      <StorageField key={target} label="目标存储" stores={stores(diskContent(vm))} optional="沿用原存储"/>
      {active && (vm?<Check name="local">在线迁移本地磁盘</Check>:<small>运行中的容器将执行重启迁移。</small>)}
      <Button type="submit" variant="primary">{active&&vm?'在线迁移':'迁移'}</Button>
    </form>}
  </Sheet>
}
