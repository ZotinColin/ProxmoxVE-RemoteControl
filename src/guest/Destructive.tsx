import {api, resourcePath, useApp, useQuery, type Resource} from '../core'
import {Button, Sheet, State} from '../ui'
import {Check, guestId, nodePath, submit, type Config} from './fields'
import {ensureStopped} from './preflight'

type Props={resource:Resource,onClose:()=>void}

export function DeleteGuest({resource:r,onClose}:Props) {
  const {run,back}=useApp()
  const base=resourcePath(r)
  const config=useQuery<Config>(base+'/config')
  const protectedGuest=!!Number(config.data?.protection)
  const disks=Object.entries(config.data||{}).filter(([key,value])=>
    /^(rootfs|(?:scsi|virtio|sata|ide|mp|efidisk|tpmstate|unused)\d+)$/.test(key)
    && (!String(value).includes('media=cdrom')||String(value).includes('cloudinit')))
  return <Sheet title={'删除 '+guestId(r)} onClose={onClose}>
    <State {...config} retry={config.reload}/>
    {config.data&&<form className="stack" onSubmit={submit(v=>{
      if(protectedGuest||r.lock||r.status!=='stopped')return
      const orphan=!!v.unreferenced
      void run({title:'永久删除 '+guestId(r),danger:true,verify:String(r.vmid),delay:3,
        detail:[r.node+' 上的配置和关联磁盘将永久删除。',v.purge&&'同时清理备份、复制和 HA 作业配置。',
          orphan&&'扫描全部已启用的存储，删除归属此实例的无引用磁盘。'].filter(Boolean).join('\n'),
        path:base,method:'DELETE',params:{purge:!!v.purge,'destroy-unreferenced-disks':orphan},after:back,
        preflight:async()=>{
          const [status,latest]=await Promise.all([api<Resource>(base+'/status/current'),api<Config>(base+'/config')])
          ensureStopped(status,latest,config.data?.digest)
        }
      })
    })}>
      <div className="guest-summary">
        <strong>配置和关联磁盘将永久删除</strong>
        {disks.map(([key,value])=><small key={key}>{key} · {String(value).split(',')[0]}</small>)}
      </div>
      {protectedGuest?<p className="danger-text">已启用删除保护。请先在基本选项中关闭。</p>:
        r.lock||r.status!=='stopped'?<p className="danger-text">请确认实例已停止且未锁定。</p>:<>
          <div>
            <Check name="purge">移除备份、复制和 HA 作业中的关联配置</Check>
            <Check name="unreferenced">同时销毁无引用磁盘</Check>
            <small>勾选后将在所有已启用存储中查找并删除归属此实例的无引用磁盘。</small>
          </div>
          <Button type="submit" variant="danger">下一步</Button>
        </>}
    </form>}
  </Sheet>
}

type ShutdownTask={type:string,id:string,user:string,status?:string}
export function StopGuest({resource:r,onClose,done}:Props&{done:()=>void}) {
  const {run,profile}=useApp()
  const root=nodePath(r.node)
  const type=r.type==='qemu'?'qmshutdown':'vzshutdown'
  const tasks=useQuery<ShutdownTask[]>(root+'/tasks',{source:'active',vmid:r.vmid,typefilter:type})
  const permissions=useQuery<Record<string,Record<string,number>>>('/access/permissions',{path:root})
  const modify=permissions.data?.[root]?.['Sys.Modify']!=null
  const owned=tasks.data?.some(t=>t.type===type&&t.status==null&&+t.id===r.vmid&&
    (modify||t.user===profile.user||!profile.token&&t.user.split('!')[0]===profile.user))
  const ha=!!r.ha?.managed||!!r.hastate&&r.hastate!=='unmanaged'
  const canOverride=!ha&&(owned||modify)
  return <Sheet title={'强制停止 '+guestId(r)} onClose={onClose}>
    <form className="stack" onSubmit={submit(v=>{
      const override=canOverride&&!!v.override
      void run({title:'强制停止 '+guestId(r),path:resourcePath(r)+'/status/stop',danger:true,
        params:override?{'overrule-shutdown':true}:undefined,
        detail:(override?'将先中止进行中的关机任务。':'')+'立即断电，未保存的数据将丢失。',after:done})
    })}>
      <p>强制停止会立即切断电源，未保存的数据将丢失。</p>
      {ha?<small>HA 管理的实例不能覆盖关机任务。</small>:
        tasks.loading||permissions.loading?<State loading/>:
        canOverride?<Check name="override" checked={!!owned}>中止进行中的关机任务</Check>:
        tasks.error?<small>未能读取关机任务，将执行普通强制停止。</small>:null}
      <Button type="submit" variant="danger">强制停止</Button>
    </form>
  </Sheet>
}
