import {useState} from 'react'
import {ArrowDown,ArrowUp,Archive,Disc3,Download,HardDrive,Link,Lock,PackageOpen,Trash2,Upload} from 'lucide-react'
import {api,bytes,label,enc,native,percent,resourcePath,taskNode,timestamp,useApp,useQuery,type Resource} from '../core'
import {Button,Facts,Field,Group,Metrics,Row,Sheet,State,Status} from '../ui'
import {choice,Editor,flag,join,Records,Selector,text,yesNo,type Input,type Item} from './shared'

import {FileBrowser} from '../guest/Backup'
import {PathACL} from './Access'
import {Prune} from './Prune'
import {backupType,volumeOwner} from './volume'

const contents:Record<string,string>={iso:'ISO 镜像',vztmpl:'容器模板',backup:'备份',images:'磁盘映像',rootdir:'容器卷',snippets:'片段',import:'导入'}
const volumeSize=(v:Item)=>v.size==null&&v['approximate-size']?'约 '+bytes(v['approximate-size']):bytes(v.size)
const isBackup=(v:Item)=>!!backupType(v)
const filename=(v:Item)=>v.volid.slice(v.volid.indexOf('/')+1)
function contentTypes(content:string){return String(content||'').split(/[,\s]+/).filter(Boolean)}

export function StorageDetail({resource:r}:{resource:Resource}){
  const path=resourcePath(r)
  const q=useQuery(path+'/status',undefined,30000)
  const {resources}=useApp()
  const s=q.data
  const [view,show]=useState('files')
  const [sort,sortBy]=useState('name'),[descending,reverse]=useState(false)
  function compare(a:Item,b:Item){
    const d=sort==='size'?(a.size??a['approximate-size']??0)-(b.size??b['approximate-size']??0):sort==='ctime'?(a.ctime??0)-(b.ctime??0):
      sort==='format'?String(a.format).localeCompare(b.format):filename(a).localeCompare(filename(b),'zh-CN',{numeric:true})
    return descending?-d:d
  }
  const [type,filter]=useState('all')
  const [add,mode]=useState('')
  const [revision,reload]=useState(0)
  const available=contentTypes(s?.content??r.content)
  const uploads=available.filter(v=>v==='iso'||v==='vztmpl')
  const used=s?.used??r.disk, total=s?.total??r.maxdisk
  const after=()=>{mode('');q.reload();reload(n=>n+1)}
  return <div className="stack">
    <div className="panel pad infra-capacity">
      <div className="between"><strong>{bytes(used)} <small>/ {bytes(total)}</small></strong><b>{total?percent(used/total):'—'}</b></div>
      <meter aria-label="空间使用率" min={0} max={1} low={.85} high={.95} optimum={0} value={total?Math.min(1,used/total):0}/>
      <div className="between"><small>{join(r.node,s?.type??r.plugintype)}</small><small>可用 {bytes(s?.avail??(total-used))}</small></div>
    </div>
    <State error={q.error} retry={q.reload}/>
    <Selector labels={{files:'内容',stats:'监控',settings:'配置'}} value={view} onChange={show}/>
    {view==='stats'&&<Metrics resource={r}/>}
    {view==='settings'&&<>
      {s&&<Facts data={{启用:flag(s.enabled),可用:flag(s.active),共享:flag(s.shared),内容:available.map(t=>contents[t]??t).join('、')}}/>}
      <Button onClick={()=>mode('config')}>编辑集群存储配置</Button>
      <PathACL path={'/storage/'+r.storage}/>
    </>}
    {view==='files'&&<>
      {!!uploads.length&&<div className="actions infra-actions">
        <Button icon={Upload} variant="primary" onClick={()=>mode('upload')}>上传</Button>
        <Button icon={Link} onClick={()=>mode('download')}>URL 下载</Button>
        {uploads.includes('vztmpl')&&<Button icon={PackageOpen} onClick={()=>mode('templates')}>模板库</Button>}
      </div>}
      <div className="actions storage-sort"><select aria-label="内容类型" className="infra-content" value={type} onChange={e=>filter(e.target.value)}>
          <option value="all">全部类型</option>
          {available.map(v=><option key={v} value={v}>{contents[v]??v}</option>)}
        </select>
        <select aria-label="排序依据" value={sort} onChange={e=>sortBy(e.target.value)}>
          {Object.entries({name:'名称',size:'大小',ctime:'日期',format:'格式'}).map(([k,t])=><option key={k} value={k}>{t}</option>)}
        </select>
        <Button icon={descending?ArrowDown:ArrowUp} aria-label={descending?'当前降序，改为升序':'当前升序，改为降序'} onClick={()=>reverse(!descending)}/>
      </div>
      <Records key={revision} title="存储内容" path={path+'/content'} params={{content:type==='all'?undefined:type}} sort={compare} search="搜索文件、实例 ID 或备注"
        row={(v,select)=><Row icon={isBackup(v)?Archive:v.format==='iso'?Disc3:HardDrive}
          title={filename(v)} sub={join(volumeOwner(v,r,resources)?.guest?.name,v.format,v.ctime?timestamp(v.ctime):'',v.notes)} end={<>{flag(v.protected)&&<Lock size={15} aria-label="已保护"/>} {volumeSize(v)}</>} onClick={select}/>}
        details={(v,close,reload)=><Volume r={r} v={v} close={close} after={()=>{close();reload();q.reload()}}/>}/>
    </>}
    {add==='config'&&<StorageEditor id={r.storage} initial={s} close={()=>mode('')} after={after}/>}
    {(add==='upload'||add==='download')&&<Import mode={add} r={r} kinds={uploads} initial={type} close={()=>mode('')} after={after}/>}
    {add==='templates'&&<Templates r={r} close={()=>mode('')} after={after}/>}
  </div>
}

function Volume({r,v,close,after}:{r:Resource,v:Item,close:()=>void,after:()=>void}){
  const {open,run,resources}=useApp()
  const disk=volumeOwner(v,r,resources)
  const guest=disk?.guest
  const path=resourcePath(r)+'/content/'+enc(v.volid)
  const backup=isBackup(v)
  const attrs=useQuery(backup?path:'')
  const [edit,setEdit]=useState(false)
  const data={...v,...(!Array.isArray(attrs.data)?attrs.data:{})}
  const [panel,show]=useState('')
  const id=Number(v.vmid||v.volid.match(/(?:vzdump-(?:qemu|lxc|openvz)-|backup\/(?:ct|vm)\/)(\d+)/)?.[1])
  if(panel==='prune')return <Prune resource={r} type={backupType(v)!} vmid={id} close={()=>show('')} after={after}/>
  if(panel==='file')return <FileBrowser node={r.node} storage={r.storage!} volume={v.volid} close={()=>show('')}/>
  const protectedVolume=flag(data.protected)
  if(edit)return <Editor title="编辑备份" onClose={()=>setEdit(false)} after={after} source={data}
    fields={[{key:'notes',label:'备注',kind:'textarea',clear:'empty'},choice('protected','保护备份',yesNo,'0')]}
    request={{title:'更新备份属性',detail:v.volid,path,method:'PUT'}}/>
  return <Sheet title={filename(v)} onClose={close}>
    <div className="stack">
      <Facts data={{卷标识:v.volid,格式:v.format,大小:volumeSize(v),实例:v.vmid,创建时间:timestamp(v.ctime),
        ...(backup?{保护:protectedVolume,备注:data.notes,加密:data.encrypted==null?undefined:flag(data.encrypted),校验:v.verification?.state}:{})}}/>
      {guest&&<Group><Row title={label(guest)} sub={join(guest.type.toUpperCase()+' '+guest.vmid,guest.node)} end="查看实例"
        onClick={()=>{close();open({kind:'guest',resource:guest})}}/></Group>}
      {disk?.blocked&&<p className="muted">磁盘关联现有实例。请从实例的配置页管理磁盘。</p>}
      {guest&&!disk?.blocked&&<p className="muted">同一 ID 的实例位于 {guest.node}。删除仅影响 {r.node} 的本地副本。</p>}
      {backup&&<>
        <State {...attrs} retry={attrs.reload}/>
        <div className="actions infra-actions">
          <Button variant="primary" onClick={()=>{close();open({kind:'restore',node:r.node,volume:v.volid,type:/vzdump-(lxc|openvz)-|backup\/ct\//.test(v.volid)?'lxc':'qemu'})}}>恢复备份</Button>
          <Button disabled={!attrs.data} onClick={()=>setEdit(true)}>编辑属性</Button>
          {v.format?.startsWith('pbs-')&&<Button onClick={()=>show('file')}>文件恢复</Button>}
          {id>0&&<Button onClick={()=>show('prune')}>清理此组 · {id}</Button>}
        </div>
      </>}
      {!disk?.blocked&&r.plugintype!=='esxi'&&<Button icon={Trash2} variant="danger" disabled={protectedVolume||backup&&!attrs.data}
        onClick={()=>void run({title:disk?'销毁磁盘':'永久删除卷',detail:join(r.node,v.volid,volumeSize(v))+'\n删除后无法恢复。',danger:true,path,method:'DELETE',after,
          delay:disk?0:5,verify:disk?String(disk.vmid||v.volid):undefined,
          preflight:disk?async()=>{
            const current=await api<Resource[]>('/cluster/resources')
            if(volumeOwner(v,r,current)?.blocked)throw Error('检测到关联实例，已取消删除。请刷新资源列表。')
          }:undefined})}>{protectedVolume?'已保护':disk?'销毁磁盘':'删除卷'}</Button>}
    </div>
  </Sheet>
}

function Import({r,mode,kinds,initial,close,after}:{r:Resource,mode:string,kinds:string[],initial:string,close:()=>void,after:()=>void}){
  const {open,toast,demo}=useApp()
  const [content,setType]=useState(kinds.includes(initial)?initial:kinds[0])
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  async function upload(){
    if(demo){setError('演示集群仅供查看');return}
    setBusy(true)
    try{
      const upid=await native<string>('upload',{path:resourcePath(r)+'/upload',content})
      after()
      if(upid?.startsWith('UPID:'))open({kind:'task',node:taskNode(upid),upid})
      else toast('上传完成')
    }catch(e){setError((e as Error).message)}finally{setBusy(false)}
  }
  const selector=<Field label="内容类型"><select disabled={busy} value={content} onChange={e=>setType(e.target.value)}>
    {kinds.map(k=><option key={k} value={k}>{contents[k]}</option>)}
  </select></Field>
  if(mode==='download')return <Editor title="从 URL 下载" onClose={close} after={after} submit="下载"
    fields={[{...text('url','文件地址','https://',true),kind:'url'},text('filename','保存文件名','debian.iso',true),text('checksum','SHA-256 校验值')]}
    transform={p=>p.checksum?{...p,'checksum-algorithm':'sha256'}:p}
    request={{path:resourcePath(r)+'/download-url',params:{content},title:'下载到 '+r.storage,detail:r.node+' 将直接访问文件地址。'}}>{selector}</Editor>
  return <Sheet title={'上传至 '+r.storage} onClose={close}>
    <div className="stack">{selector}
      <State error={error}/>
      <Button icon={Upload} variant="primary" onClick={()=>void upload()} disabled={busy}>{busy?'正在上传…':'选择文件并上传'}</Button>
    </div>
  </Sheet>
}
function Templates({r,close,after}:{r:Resource,close:()=>void,after:()=>void}){
  const {run}=useApp()
  const path='/nodes/'+enc(r.node)+'/aplinfo'
  return <Sheet title="容器模板库" onClose={close}>
    <Records title="可下载模板" path={path} search="搜索模板" row={v=><Row icon={Download} title={v.template} sub={join(v.section,bytes(v.size))}
      onClick={()=>void run({title:'下载到 '+r.storage,detail:v.template,path,params:{storage:r.storage,template:v.template},after})}/>}/>
  </Sheet>
}

export function StorageConfigs(){
  return <Records title="集群存储" path="/storage" create="添加"
    row={(s,select)=><Row icon={HardDrive} title={s.storage} sub={join(s.type,s.path??s.pool??s.server??s.vgname)} end={<Status value={flag(s.disable)?'disabled':'enabled'}/>} onClick={select}/>}
    details={(s,close,reload)=><StorageEditor id={s.storage} initial={s} close={close} after={reload}/>}/>
}
function StorageEditor({id,initial,close,after}:{id?:string,initial?:Item,close:()=>void,after:()=>void}){
  const path=id?'/storage/'+enc(id):'/storage'
  const q=useQuery(id?path:'')
  if(id&&!q.data)return <Sheet title={id} onClose={close}><State {...q} retry={q.reload}/></Sheet>
  const s=Array.isArray(q.data)?initial:q.data
  const iff=(...types:string[])=>(v:Record<string,string>)=>types.includes(v.type)
  const kinds={dir:'目录',nfs:'NFS',cifs:'SMB / CIFS',lvm:'LVM',lvmthin:'LVM-Thin',zfspool:'ZFS',pbs:'Proxmox Backup Server',btrfs:'Btrfs',rbd:'RBD'}
  const fields:Input[]=[
    {...choice('type','类型',kinds,'dir'),required:true,when:()=>!id},
    {...text('storage','存储 ID','local-ssd',true),when:()=>!id},
    {...text('path','本地路径','/mnt/data',true),when:v=>!id&&iff('dir','btrfs')(v)},
    {...text('server','服务器地址','192.168.1.20',true),when:v=>!id&&iff('nfs','cifs','pbs')(v)},
    {...text('share','共享名称','share',true),when:v=>!id&&v.type==='cifs'},
    {...text('export','导出路径','/volume1/share',true),when:v=>!id&&v.type==='nfs'},
    {...text('datastore','数据存储',undefined,true),when:v=>!id&&v.type==='pbs'},
    {...text('username','用户名'),when:iff('cifs','pbs','rbd')},
    {key:'password',kind:'password',label:'密码',when:iff('cifs','pbs')},
    {...text('fingerprint','证书指纹'),when:iff('pbs')},
    {...text('vgname','卷组',undefined,true),when:v=>!id&&iff('lvm','lvmthin')(v)},
    {...text('thinpool','精简池',undefined,true),when:v=>!id&&v.type==='lvmthin'},
    {...text('pool','存储池',undefined,true),when:v=>!id&&iff('zfspool','rbd')(v)},
    {...text('content','内容类型'),hint:'逗号分隔，例如 images,rootdir 或 iso,vztmpl,backup',clear:'delete'},
    {...text('nodes','限制节点','留空表示全部节点'),clear:'delete'},
    {...text('prune-backups','备份保留策略','keep-last=3,keep-weekly=2'),when:iff('nfs','cifs','pbs','dir','btrfs'),clear:'delete'},
    {...choice('shared','共享',yesNo),when:iff('dir','lvm','btrfs')},
    choice('disable','禁用',yesNo,'0')
  ]
  return <Editor title={id||'添加存储'} fields={fields} onClose={close} after={after} source={s}
    request={{path,method:id?'PUT':'POST',title:id?'修改存储 '+id:'添加集群存储',params:{digest:s?.digest}}}
    remove={id?{path,method:'DELETE',title:'移除存储 '+id,detail:'集群将移除此配置，依赖它的实例可能无法启动。',params:{digest:s?.digest}}:undefined}>
    {s&&<Facts data={{类型:s.type,位置:s.path??s.server??s.pool??s.vgname}}/>}
  </Editor>
}
