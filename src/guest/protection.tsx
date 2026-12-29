import {useState} from 'react'
import {ArchiveRestore, Camera, Copy, FileText, HardDriveDownload, History, Pencil, Plus, RefreshCw, Trash2} from 'lucide-react'
import {api, bytes, enc, resourcePath, timestamp, useApp, useQuery, type Resource} from '../core'
import {Button, Facts, Field, Group, Row, Section, Sheet, State} from '../ui'
import {guestId, nodePath, StorageField, storeContent, submit, useStorage, type Config, type Volume} from './fields'
import {agentEnabled, snapshotTree, type Snapshot} from './preflight'
import {Clone} from './transfer'

type Feature={hasFeature:number|boolean}
export function Snapshots({resource:r}:{resource:Resource}) {
  const {run}=useApp()
  const base=resourcePath(r),path=base+'/snapshot'
  const query=useQuery<Snapshot[]>(path,undefined,5000)
  const feature=useQuery<Feature>(base+'/feature',{feature:'snapshot'},15000)
  const items=query.data||[]
  const current=items.find(s=>s.name==='current')
  const [selected,select]=useState('')
  const snap=items.find(s=>s.name===selected)
  const [mode,show]=useState('')
  const close=()=>{show('');select('')}
  const reload=()=>{query.reload();feature.reload()}
  const done=()=>{close();reload()}
  const target=path+'/'+enc(selected)
  const historical=useQuery<Config>(mode==='config'?target+'/config':'')
  const running=current?.running==null?r.status==='running':!!current.running
  const includeRam=r.type==='qemu'&&running
  const [ram,setRam]=useState(true)
  const config=useQuery<Config>(mode==='new'&&includeRam?base+'/config':'',{current:true})
  const warn=includeRam&&!ram&&!agentEnabled(config.data?.agent)
  const supported=!!feature.data?.hasFeature&&!feature.error
  const checkSnapshot=async()=>{
    const latest=(await api<Snapshot[]>(path)).find(s=>s.name===selected)
    if(!latest||latest.snapstate||latest.snaptime!==snap?.snaptime)throw new Error('快照已变化，请刷新后重试。')
  }
  return <Section title="快照" action={<div className="actions">
    <Button variant="plain" icon={RefreshCw} aria-label="刷新快照" onClick={reload}/>
    <Button variant="plain" icon={Plus} disabled={!supported||!!query.error} onClick={()=>{setRam(true);show('new')}}>创建</Button>
  </div>}>
    <State loading={!query.data&&query.loading} error={query.error||feature.error} retry={reload} empty={!items.length}/>
    {feature.data&&!feature.data.hasFeature&&<p className="muted">当前磁盘或设备配置不支持创建快照。</p>}
    <Group>{snapshotTree(items).map(({item:s,depth})=><div key={s.name} className="guest-snap" style={{paddingInlineStart:Math.min(depth,5)*14}}>
      {s.name==='current'?<Row icon={History} title="当前位置" sub={s.parent?'基于 '+s.parent:'初始状态'} end={running?'运行中':'已停止'}/>:
        <Row icon={Camera} title={s.name} end={s.snapstate|| (s.vmstate?'含内存':undefined)}
          sub={[s.parent&&'上级 '+s.parent,timestamp(s.snaptime),s.description].filter(Boolean).join(' · ')} onClick={()=>{select(s.name);show('actions')}}/>}
    </div>)}</Group>
    {mode==='actions' && snap && <Sheet title={snap.name} onClose={close}>
      <div className="stack">
        <small>{[timestamp(snap.snaptime),snap.parent && '上级 '+snap.parent,snap.vmstate?'含内存':''].filter(Boolean).join(' · ')}</small>
        {snap.description && <p>{snap.description}</p>}
        <Group>
          <Row title="快照配置" icon={FileText} onClick={()=>show('config')}/>
          <Row title="编辑备注" icon={Pencil} onClick={()=>show('edit')}/>
          <Row title="克隆" icon={Copy} onClick={()=>show('clone')}/>
          <Row title="回滚" icon={History} onClick={()=>{
            void run({title:'回滚到 '+snap.name,detail:guestId(r)+' 将停止，快照之后的变更将丢失。'+(snap.vmstate?'含内存的快照会自动恢复运行。':''),
              path:target+'/rollback',danger:true,preflight:checkSnapshot,delay:3,after:done})
          }}/>
          <Row title="删除快照" icon={Trash2} danger onClick={()=>{
            void run({title:'删除快照 '+snap.name,detail:guestId(r)+' 将永久失去此还原点。',path:target,method:'DELETE',
              danger:true,preflight:checkSnapshot,delay:3,after:done})
          }}/>
        </Group>
      </div>
    </Sheet>}
    {mode==='config'&&snap&&<Sheet title={'快照配置 · '+selected} onClose={()=>show('actions')}>
      <State {...historical} retry={historical.reload}/>
      {historical.data&&<Facts data={Object.fromEntries(Object.entries(historical.data).sort(([a],[b])=>a.localeCompare(b)))}/>}
    </Sheet>}
    {mode==='clone' && snap && <Clone resource={r} template={false} onClose={close} snapshot={snap.name}/>}
    {(mode==='edit'&&snap||mode==='new') && <Sheet title={snap?'编辑备注':'创建快照'} onClose={close}>
      <form className="stack" onSubmit={submit(v=>{
        if(snap) void run({title:'编辑 '+snap.name,detail:guestId(r),path:target+'/config',method:'PUT',params:{description:v.description},after:done})
        else if(supported) void run({title:'创建快照 '+v.snapname,detail:guestId(r)+(includeRam&&ram?' · 含内存':'')+(warn?'，文件系统可能不一致。':''),path,params:{
          snapname:v.snapname,description:v.description||undefined,vmstate:includeRam?ram:undefined
        },preflight:async()=>{
          if(!(await api<Feature>(base+'/feature','GET',{feature:'snapshot'})).hasFeature)throw new Error('当前配置不再支持快照。')
        },after:done})
      })}>
        {!snap && <Field label="名称" hint="以字母开头，可使用数字、下划线和短横线">
          <input name="snapname" required autoCapitalize="none" maxLength={40} pattern="(?!current$)[a-zA-Z][a-zA-Z0-9_\-]*"/>
        </Field>}
        <Field label="备注"><textarea name="description" rows={3} defaultValue={snap?.description}/></Field>
        {!snap&&includeRam&&<>
          <label className="guest-check"><input type="checkbox" checked={ram} onChange={e=>setRam(e.target.checked)}/>包含内存</label>
          {warn&&<p className="danger-text" role="alert">未确认启用 QEMU Guest Agent。建议包含内存，避免运行中的文件系统状态不一致。</p>}
        </>}
        {!snap&&!supported&&<small>当前无法创建快照，请刷新实例配置。</small>}
        <Button type="submit" variant="primary" disabled={!snap&&!supported}>{snap?'保存':'创建快照'}</Button>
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
