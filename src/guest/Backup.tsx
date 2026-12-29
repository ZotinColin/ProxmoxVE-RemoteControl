import {useState} from 'react'
import {ArchiveRestore,Folder,HardDriveDownload,FileText,Download,Undo2} from 'lucide-react'
import {bytes,enc,native,timestamp,useApp,useCapabilities,useQuery,type Resource} from '../core'
import {Button,Field,Group,Row,Section,Sheet,State} from '../ui'
import {Check,guestId,nodePath,StorageField,storeContent,submit,useStorage,type Volume} from './fields'
import {Choice,Fold} from './FormParts'

type BackupVolume=Volume&{format?:string,subtype?:string,encrypted?:boolean,protected?:boolean,verification?:{state:string},'crypt-mode'?:string}
export function Backup({resource:r}:{resource:Resource}){
  const {open}=useApp()
  const {can}=useCapabilities()
  const {stores,error,loading,reload}=useStorage(r.node)
  const available=stores('backup')
  const [chosen,choose]=useState('')
  const store=available.find(s=>s.storage===chosen)??available[0]
  const storage=store?.storage||''
  const [all,setAll]=useState(false),[search,find]=useState('')
  const [mode,show]=useState('')
  const [selected,pick]=useState<BackupVolume>()
  const query=useQuery<BackupVolume[]>(storeContent(r.node,storage),{content:'backup',vmid:all?undefined:r.vmid})
  const vm=r.type==='qemu',pbs=store?.type==='pbs'
  const backups=(query.data||[]).filter(v=>{
    const isVm=v.format==='pbs-vm'||v.subtype==='qemu'||/:(backup\/vzdump-qemu-|backup\/vm\/)/.test(v.volid)
    const known=isVm||v.format==='pbs-ct'||v.subtype==='lxc'||/:(backup\/vzdump-lxc-|backup\/ct\/)/.test(v.volid)
    return (!known||isVm===vm)&&(all||!v.vmid||+v.vmid===r.vmid)&&[v.volid,v.notes,v.vmid].join(' ').toLowerCase().includes(search.toLowerCase())
  }).sort((a,b)=>(b.ctime||0)-(a.ctime||0))
  const close=()=>show('')
  const config=useQuery<string>(mode==='config'?nodePath(r.node)+'/vzdump/extractconfig':'',{volume:selected?.volid})
  return <div className="stack">
    <State loading={loading} error={error} retry={reload}/>
    <StorageField label="备份存储" stores={available} value={storage} onChange={choose}/>
    {can('/vms/'+r.vmid,'VM.Backup')&&<Button icon={HardDriveDownload} disabled={!storage} onClick={()=>show('new')} variant="primary">立即备份</Button>}
    {storage&&<Section title="备份记录" action={<label className="guest-check"><input type="checkbox" checked={all} onChange={e=>setAll(e.target.checked)}/>所有{vm?'虚拟机':'容器'}</label>}>
      <input value={search} type="search" aria-label="搜索备份" placeholder="搜索 ID、卷或备注" onChange={e=>find(e.target.value)}/>
      <State {...query} retry={query.reload} empty={!backups.length}/>
      <Group>{backups.map(v=><Row key={v.volid} title={[v.vmid,v.ctime?timestamp(v.ctime):v.volid].filter(Boolean).join(' · ')} icon={ArchiveRestore}
        sub={[v.format,bytes(v.size),v.protected?'已保护':'',v['crypt-mode']||(v.encrypted?'已加密':''),v.verification?.state,v.notes].filter(Boolean).join(' · ')}
        onClick={()=>{pick(v);show('actions')}}/>)}</Group>
    </Section>}
    {mode==='new'&&<BackupNow r={r} pbs={pbs} storage={storage} close={close} done={()=>{close();query.reload()}}/>}
    {mode==='actions'&&selected&&<Sheet title="备份操作" onClose={close}>
      <div className="stack"><small>{selected.volid}</small>
        <Group>
          <Row title="恢复" icon={ArchiveRestore} onClick={()=>{close();open({kind:'restore',volume:selected.volid,type:vm?'qemu':'lxc',node:r.node})}}/>
          <Row title="查看备份配置" icon={FileText} onClick={()=>show('config')}/>
          {pbs&&<Row title="恢复文件" icon={Folder} onClick={()=>show('files')}/>}
        </Group>
      </div>
    </Sheet>}
    {mode==='config'&&<Sheet title="备份配置" onClose={()=>show('actions')}><State {...config} retry={config.reload}/><pre className="guest-pre">{config.data}</pre></Sheet>}
    {mode==='files'&&selected&&<FileBrowser node={r.node} volume={selected.volid} storage={storage} close={()=>show('actions')}/>}
  </div>
}

function BackupNow({r,storage,pbs,close,done}:{r:Resource,storage:string,pbs:boolean,close:()=>void,done:()=>void}){
  const {run}=useApp()
  const path=nodePath(r.node)+'/vzdump'
  const q=useQuery(path+'/defaults',{storage})
  const [send,set]=useState<string>()
  const d=q.data||{}
  const retention=String(d['prune-backups']||'')
  const notify=send||(d['notification-mode']==='legacy-sendmail'||d['notification-mode']==='auto'&&d.mailto?'legacy-sendmail':'notification-system')
  return <Sheet title="立即备份" onClose={close}>
    <State {...q} retry={q.reload}/>
    {!q.loading&&<form className="stack" onSubmit={submit(v=>{
      const notes=v.notes.replaceAll('\\','\\\\').replaceAll('\n','\\n')
      void run({title:'备份 '+guestId(r),path,detail:[storage,v.mode!=='snapshot'&&'备份期间服务将中断。',v.remove&&'将按 '+retention+' 清理旧备份。'].filter(Boolean).join('\n'),
        params:{vmid:r.vmid,storage,mode:v.mode,compress:v.compress||undefined,
          'notification-mode':v.notify,mailto:v.mailto||undefined,'pbs-change-detection-mode':v.detect||undefined,
          remove:!!v.remove,protected:v.protected||undefined,'notes-template':notes||undefined},danger:!!v.remove||v.mode!=='snapshot',after:done})
    })}>
      <Choice label="模式" name="mode" choices={{snapshot:'快照',suspend:'暂停',stop:'停止'}} initial={d.mode||'snapshot'}/>
      {!pbs&&<Choice label="压缩" name="compress" choices={{zstd:'ZSTD',lzo:'LZO',gzip:'GZIP',0:'不压缩'}} initial={d.compress||'zstd'}/>}
      {pbs&&r.type==='lxc'&&<Choice label="变更检测" name="detect" initial={d['pbs-change-detection-mode']} choices={{'':'默认',data:'按数据',metadata:'按元数据'}}/>}
      <Field label="备注模板"><textarea name="notes" rows={2} defaultValue={String(d['notes-template']??'{{guestname}}').replace(/\\(n|\\)/g,(_,s)=>s==='n'?'\n':'\\')}/></Field>
      <Check name="protected">保护新备份</Check>
      {retention&&!retention.includes('keep-all=1')&&<Check name="remove">按保留策略清理旧备份 · {retention}</Check>}
      <Fold title="备份通知">
        <Choice label="通知方式" name="notify" choices={{'notification-system':'全局通知系统','legacy-sendmail':'发送邮件'}} initial={notify} onChange={set}/>
        {notify==='legacy-sendmail'&&<Field label="收件人"><input name="mailto" required defaultValue={d.mailto}/></Field>}
      </Fold>
      <Button type="submit" variant="primary">开始备份</Button>
    </form>}
  </Sheet>
}
type FileEntry={filepath:string,leaf:boolean,text:string,size?:number,type:string}
export function FileBrowser({node,storage,volume,close}:{node:string,storage:string,volume:string,close:()=>void}){
  const [dirs,enter]=useState<FileEntry[]>([])
  const [busy,set]=useState(false)
  const {toast,demo}=useApp()
  const dir=dirs.at(-1)
  const path=nodePath(node)+'/storage/'+enc(storage)+'/file-restore'
  const q=useQuery<FileEntry[]>(path+'/list',{volume,filepath:dir?.filepath||'/'})
  const download=async(file:FileEntry,tar=false)=>{
    if(busy||demo)return
    set(true)
    try{
      await native('download',{path:path+'/download',params:{volume,filepath:file.filepath,...(tar?{tar:1}:{})},
        filename:file.text.replace(/[\\/]/g,'_')+(file.type==='d'?tar?'.tar.zst':'.zip':'')})
    }catch(e){toast((e as Error).message)}finally{set(false)}
  }
  const up=()=>dir?enter(dirs.slice(0,-1)):close()
  return <Sheet title="备份文件" onClose={up}>
    <div className="stack">
      <div className="actions"><Button icon={Undo2} onClick={up}>{dir?'上一级':'返回'}</Button><small>/{dirs.map(d=>d.text).join('/')}</small></div>
      {dir?.type==='d'&&<div className="actions">{['ZIP','TAR.ZST'].map((s,i)=><Button icon={Download} key={s} disabled={busy||demo} onClick={()=>void download(dir,!!i)}>{s}</Button>)}</div>}
      <State {...q} retry={q.reload} empty={!q.data?.length}/>
      <Group>{q.data?.map(file=><Row key={file.filepath} icon={file.leaf?Download:Folder} title={file.text} sub={file.size!=null?bytes(file.size):undefined}
        onClick={()=>file.leaf?void download(file):enter([...dirs,file])}/>)}</Group>
    </div>
  </Sheet>
}
