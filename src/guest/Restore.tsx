import {useState} from 'react'
import {ArchiveRestore} from 'lucide-react'
import {api,useApp,useCapabilities,useQuery,resourcePath,type Resource} from '../core'
import {Button,Field,Group,Row,State,Tabs} from '../ui'
import {Check,NextId,nodePath,StorageField,submit,useStorage,type Kind,type Config} from './fields'
import {Choice,Fold,Num} from './FormParts'
import {readBackup,restoreOptions} from './editorParams'
import {ensureStopped} from './preflight'

export function Restore({node,volume,type}:{node:string,volume:string,type:Kind}) {
  const {run,back,resources}=useApp()
  const {can}=useCapabilities()
  const vm=type==='qemu'
  const {stores,error,reload,loading}=useStorage(node)
  const [mode,choose]=useState('new')
  const [target,set]=useState('')
  const [live,setLive]=useState(false)
  const source=useQuery<string>(nodePath(node)+'/vzdump/extractconfig',{volume})
  const {config,uid,stores:original}=readBackup(typeof source.data==='string'?source.data:'')
  const available=stores(vm?'images':'rootdir')
  const same=vm&&!!source.data&&original.every(k=>available.some(s=>s.storage===k))
  const pbs=stores('backup').some(s=>volume.startsWith(s.storage+':')&&s.type==='pbs')
  const replace=mode==='replace'
  const guests=resources.filter(g=>g.type===type&&g.node===node&&g.status==='stopped'&&!g.template&&can('/vms/'+g.vmid,'VM.Allocate'))
  const selected=replace&&guests.find(g=>String(g.vmid)===target)
  const base=selected?resourcePath(selected):''
  const status=useQuery<Resource>(base?base+'/status/current':'')
  const existing=useQuery<Config>(base?base+'/config':'')
  const mismatch=replace&&!!uid&&!!status.data?.uid&&uid!==status.data.uid
  const protectedGuest=!!Number(existing.data?.protection)
  const title=replace?'覆盖现有实例':vm?'恢复为新虚拟机':'恢复为新容器'
  return <form className="stack" onSubmit={submit(v=>{
    if(replace&&(!base||!status.data||!existing.data||protectedGuest||mismatch&&!v.mismatch))return
    const params=restoreOptions(vm,volume,v,replace,vm&&pbs&&live)
    void run({title,detail:[volume,node+' → '+v.vmid+' · '+(v.storage||'原存储布局'),
      replace&&'将永久覆盖原实例的配置与磁盘。',mismatch&&'此备份与现有实例的唯一 ID 不同，恢复后保留现有身份。',
      live&&'在线恢复失败可能导致新写入的数据丢失。'].filter(Boolean).join('\n'),
      danger:replace||live,verify:replace?v.vmid:undefined,delay:replace?5:0,path:nodePath(node)+'/'+type,params,after:back,
      preflight:async()=>{
        if(!replace){await api('/cluster/nextid','GET',{vmid:v.vmid});return}
        const [current,latest]=await Promise.all([api<Resource>(base+'/status/current'),api<Config>(base+'/config')])
        ensureStopped(current,latest,existing.data?.digest)
        if(current.uid!==status.data?.uid)throw new Error('目标实例身份已变化，请重新检查。')
      }})
  })}>
    <Group><Row icon={ArchiveRestore} title={node} sub={volume}/></Group>
    <Tabs value={mode} onChange={choose} items={[{value:'new',label:'新建实例'},{value:'replace',label:'覆盖现有实例'}]}/>
    <div className="panel pad stack">
      {!replace?<NextId/>:<>
        <Choice name="vmid" label="已停止的同类型实例" initial={target} required onChange={set}
          choices={{'':'选择覆盖目标',...Object.fromEntries(guests.map(g=>[String(g.vmid),g.vmid+' · '+(g.name||type)]))}}/>
        <State loading={existing.loading||status.loading} error={existing.error||status.error} retry={()=>{status.reload();existing.reload()}}/>
        {protectedGuest&&<p className="danger-text">实例已启用删除保护。</p>}
        {base&&<div className="guest-summary"><strong>原实例的配置和磁盘将被覆盖</strong><small>目标身份 · {status.data?.uid||'未提供'}</small>
          <small>备份身份 · {uid||'未提供'}</small></div>}
        {base&&(mismatch||!uid||!status.data?.uid)&&<label className="guest-check">
          <input key={target} name="mismatch" type="checkbox" required={mismatch}/>{mismatch?'身份不同，确认保留现有实例身份并覆盖':'身份无法完整核对，允许不同身份的备份'}</label>}
      </>}
      <State error={error||source.error} retry={()=>{reload();source.reload()}} loading={loading||source.loading}/>
      <StorageField label="目标存储" key={String(same)} stores={available} optional={same?'沿用备份的原存储布局':undefined}/>
      <Fold title="调整名称与资源">
        <Field label={vm?'名称':'主机名'}><input name={vm?'name':'hostname'} placeholder={config.name||config.hostname} autoCapitalize="none"/></Field>
        <div className="guest-pair">
          <Num name="cores" label="核心数" min={1} placeholder={config.cores}/>
          {vm&&<Num name="sockets" label="CPU 插槽" min={1} placeholder={config.sockets}/>}
          <Num name="memory" label="内存 (MiB)" min={16} placeholder={config.memory}/>
          <Num name="bwlimit" label="带宽 (KiB/s)" placeholder="默认"/>
        </div>
        {!vm&&<Choice name="unprivileged" label="容器权限" choices={{'':'沿用备份',1:'无特权',0:'特权'}}/>}
      </Fold>
      <Check name="unique" checked>生成新 MAC 地址</Check>
      {!replace&&<Check name="ha">纳入 HA 管理</Check>}
      {vm&&pbs&&<label className="guest-check"><input type="checkbox" checked={live} onChange={e=>setLive(e.target.checked)}/>从 PBS 在线恢复并立即启动</label>}
      {live?<small className="danger-text">在线恢复失败时，启动后新写入的数据可能丢失。</small>:<Check name="start">恢复后启动</Check>}
      <small>静态 IP 会沿用备份配置。原实例仍在运行时，请先修改地址。</small>
    </div>
    <Button type="submit" icon={ArchiveRestore} variant={replace?'danger':'primary'} disabled={loading||source.loading||!!error||replace&&(!base||!existing.data||!status.data||protectedGuest)}>{title}</Button>
  </form>
}
