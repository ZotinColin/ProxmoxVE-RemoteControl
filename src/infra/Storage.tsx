import {usePageTab} from '../core'
import {useState} from 'react'
import {ArrowDown,ArrowUp,Archive,Disc3,Download,HardDrive,Link,Lock,PackageOpen,Trash2,Upload} from 'lucide-react'
import {api,bytes,label,enc,native,percent,resourcePath,taskNode,timestamp,useApp,useQuery,type Resource} from '../core'
import {Button,Facts,Field,Group,Metrics,Row,Sheet,State,Status} from '../ui'
import {choice,Editor,flag,join,Records,Selector,text,yesNo,type Input,type Item} from './shared'

import {FileBrowser} from '../guest/Backup'
import {PathACL} from './Access'
import {Templates,Transfer} from './Media'
import {StorageEditor} from './StorageEditor'
export {StorageConfigs} from './StorageEditor'
import {ImportGuest} from '../guest/Import'
import {Prune} from './Prune'
import {backupType,volumeOwner} from './volume'

const contents:Record<string,string>={iso:'ISO 镜像',vztmpl:'容器模板',backup:'备份',images:'磁盘映像',rootdir:'容器卷',snippets:'片段',import:'导入'}
const volumeSize=(v:Item)=>v.size==null&&v['approximate-size']?'约 '+bytes(v['approximate-size']):bytes(v.size)
const isBackup=(v:Item)=>!!backupType(v)
const filename=(v:Item)=>v.volid.slice(v.volid.indexOf('/')+1)
function contentTypes(content:string){return String(content||'').split(/[,\s]+/).filter(Boolean)}

export function StorageDetail({resource:r,initial}:{resource:Resource,initial?:string}){
  const path=resourcePath(r)
  const q=useQuery(path+'/status',undefined,30000)
  const {resources}=useApp()
  const s=q.data
  const [view,show]=usePageTab(r,initial||'files')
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
  const uploads=available.filter(v=>['iso','vztmpl','import'].includes(v))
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
    {(add==='upload'||add==='download')&&<Transfer mode={add} r={r} kinds={uploads} initial={type} close={()=>mode('')} after={after}/>}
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
  if(panel==='import')return <ImportGuest node={r.node} volume={v.volid} format={v.format} close={()=>show('')} after={after}/>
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
      {(v.content==='import'||v.volid.includes(':import/')||r.plugintype==='esxi')&&<Button variant="primary" onClick={()=>show('import')}>导入到虚拟机</Button>}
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
