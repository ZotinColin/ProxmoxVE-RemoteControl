import {useState} from 'react'
import {ArchiveRestore, Camera, Copy, HardDriveDownload, History, Pencil, Plus, RefreshCw, Trash2} from 'lucide-react'
import {bytes, enc, resourcePath, timestamp, useApp, useQuery, type Resource} from '../core'
import {Button, Field, Group, Row, Section, Sheet, State} from '../ui'
import {Check, guestId, nodePath, StorageField, storeContent, submit, useStorage, type Volume} from './fields'
import {Clone} from './transfer'

type Snapshot = {name:string, description?:string, parent?:string, snaptime?:number, vmstate?:number}
export function Snapshots({resource:r}:{resource:Resource}) {
  const {run}=useApp()
  const path=resourcePath(r)+'/snapshot'
  const query=useQuery<Snapshot[]>(path)
  const current=query.data?.find(s=>s.name==='current')
  const items=query.data?.filter(s=>s.name!=='current').sort((a,b)=>(b.snaptime||0)-(a.snaptime||0))||[]
  const [snap,select]=useState<Snapshot>()
  const [mode,show]=useState('')
  const close=()=>{show('');select(undefined)}
  const done=()=>{close();query.reload()}
  const target=path+'/'+enc(snap?.name||'')
  return <Section title="快照" action={<div className="actions">
    <Button variant="plain" icon={RefreshCw} aria-label="刷新快照" onClick={query.reload}/>
    <Button variant="plain" icon={Plus} onClick={()=>show('new')}>创建</Button>
  </div>}>
    <State {...query} retry={query.reload} empty={!items.length}/>
    <Group>
      {items.map(s=><Row key={s.name} icon={Camera} title={s.name} end={current?.parent===s.name?'当前基点':undefined}
        sub={[timestamp(s.snaptime),s.description].filter(Boolean).join(' · ')} onClick={()=>{select(s);show('actions')}}/>)}
    </Group>
    {mode==='actions' && snap && <Sheet title={snap.name} onClose={close}>
      <div className="stack">
        <small>{[timestamp(snap.snaptime),snap.parent && '上级 '+snap.parent,snap.vmstate?'含内存':''].filter(Boolean).join(' · ')}</small>
        {snap.description && <p>{snap.description}</p>}
        <Group>
          <Row title="编辑备注" icon={Pencil} onClick={()=>show('edit')}/>
          <Row title="克隆" icon={Copy} onClick={()=>show('clone')}/>
          <Row title="回滚" icon={History} onClick={()=>{
            void run({title:'回滚到 '+snap.name,detail:guestId(r)+' 将停止，快照之后的变更将丢失。'+(snap.vmstate?'含内存的快照会自动恢复运行。':''),
              path:target+'/rollback',danger:true,after:done})
          }}/>
          <Row title="删除快照" icon={Trash2} danger onClick={()=>{
            void run({title:'删除快照 '+snap.name,detail:guestId(r),path:target,method:'DELETE',danger:true,after:done})
          }}/>
        </Group>
      </div>
    </Sheet>}
    {mode==='clone' && snap && <Clone resource={r} template={false} onClose={close} snapshot={snap.name}/>}
    {(mode==='edit'||mode==='new') && <Sheet title={snap?'编辑备注':'创建快照'} onClose={close}>
      <form className="stack" onSubmit={submit(v=>{
        if(snap) void run({title:'编辑 '+snap.name,detail:guestId(r),path:target+'/config',method:'PUT',params:{description:v.description},after:done})
        else void run({title:'创建快照 '+v.snapname,detail:guestId(r),path,params:{
          snapname:v.snapname,description:v.description||undefined,vmstate:v.vmstate||undefined
        },after:done})
      })}>
        {!snap && <Field label="名称" hint="以字母开头，可使用数字、下划线和短横线">
          <input name="snapname" required autoCapitalize="none" maxLength={40} pattern="(?!current$)[a-zA-Z][a-zA-Z0-9_\-]*"/>
        </Field>}
        <Field label="备注"><textarea name="description" rows={3} defaultValue={snap?.description}/></Field>
        {!snap && r.type==='qemu' && r.status==='running' && <Check name="vmstate">包含内存</Check>}
        <Button type="submit" variant="primary">{snap?'保存':'创建快照'}</Button>
      </form>
    </Sheet>}
  </Section>
}

export function Backup({resource:r}:{resource:Resource}) {
  const {run,open}=useApp()
  const {stores,error,loading,reload}=useStorage(r.node)
  const available=stores('backup')
  const [chosen,choose]=useState('')
  const store=available.find(s=>s.storage===chosen)??available[0]
  const storage=store?.storage||''
  const [creating,show]=useState(false)
  const query=useQuery<Volume[]>(storeContent(r.node,storage),{content:'backup',vmid:r.vmid})
  const backups=(query.data||[]).filter(v=>!v.vmid||+v.vmid===r.vmid).sort((a,b)=>(b.ctime||0)-(a.ctime||0))
  const vm=r.type==='qemu'
  return <div className="stack">
    <State loading={loading} error={error} retry={reload}/>
    <StorageField label="备份存储" stores={available} value={storage} onChange={choose}/>
    <Button icon={HardDriveDownload} disabled={!storage} onClick={()=>show(true)} variant="primary">立即备份</Button>
    {storage && <Section title="恢复到新 ID" action={<Button variant="plain" icon={RefreshCw} aria-label="刷新备份" onClick={query.reload}/>}>
      <State {...query} retry={query.reload} empty={!backups.length}/>
      <Group>{backups.map(v=><Row key={v.volid} title={v.ctime?timestamp(v.ctime):v.volid}
        icon={ArchiveRestore} sub={[bytes(v.size),v.notes||v.volid].join(' · ')}
        onClick={()=>open({kind:'restore',volume:v.volid,type:vm?'qemu':'lxc',node:r.node})}/>)}</Group>
    </Section>}
    {creating && <Sheet title="立即备份" onClose={()=>show(false)}>
      <form className="stack" onSubmit={submit(v=>{
        void run({title:'备份 '+guestId(r),detail:storage+(v.mode==='snapshot'?'':'，备份期间服务将中断。'),
          path:nodePath(r.node)+'/vzdump',params:{vmid:r.vmid,storage,mode:v.mode,compress:v.compress||undefined,
            remove:false,'notes-template':v.notes||undefined},danger:v.mode!=='snapshot',after:()=>{show(false);query.reload()}})
      })}>
        <Field label="模式"><select name="mode"><option value="snapshot">快照</option><option value="suspend">暂停</option><option value="stop">停止</option></select></Field>
        {store.type!=='pbs' && <Field label="压缩"><select name="compress"><option value="zstd">ZSTD</option><option value="lzo">LZO</option><option value="gzip">GZIP</option><option value="0">不压缩</option></select></Field>}
        <Field label="备注"><input name="notes" placeholder={r.name} defaultValue="{{guestname}}"/></Field>
        <Button type="submit" variant="primary">开始备份</Button>
      </form>
    </Sheet>}
  </div>
}
