import {useState,useEffect} from 'react'
import {Download,Package,Search} from 'lucide-react'
import {api,bytes,enc,native,resourcePath,taskNode,useApp,useQuery,type Resource} from '../core'
import {Button,Facts,Field,Group,Row,Sheet,State,Tabs} from '../ui'
import {join,type Item} from './shared'
import {mediaName,hashLengths,ociParts} from './media'

type Props={r:Resource,close:()=>void,after:()=>void}
type Pick={uploadId:string,filename:string,size:number,mime:string}
const kinds:Record<string,string>={import:'导入',iso:'ISO 镜像',vztmpl:'容器模板'}
const hints:Record<string,string>={import:'OVA、QCOW2、RAW、VMDK 或 IMG',iso:'ISO 或 IMG',vztmpl:'tar.gz、tar.xz 或 tar.zst'}
export function Transfer({r,mode,kinds:types,initial,close,after}:Props&{mode:string,kinds:string[],initial:string}){
  const {open,toast,demo,run}=useApp()
  const [content,change]=useState(types.includes(initial)?initial:types[0])
  const [busy,work]=useState(false),[error,warn]=useState('')
  const [file,select]=useState<Pick>(),[sent,update]=useState(0)
  const [filename,rename]=useState(''),[url,address]=useState(''),[secure,verify]=useState(true)
  const [info,inspect]=useState<Item>(),[compression,unpack]=useState(''),[format,choose]=useState('')
  const [algo,algorithm]=useState(''),[checksum,hash]=useState('')
  const upload=mode==='upload',base=resourcePath(r)
  const target=mediaName(content,filename,format)
  const checksumSize=hashLengths[algo as keyof typeof hashLengths]
  const validHash=!algo||checksum.trim().length===checksumSize&&/^[a-f0-9]+$/i.test(checksum.trim())
  const validUrl=/^https?:\/\/[^\s/]+/i.test(url)
  const valid=target&&target.length<=255&&validHash&&(upload?file:validUrl)
  const source={url,'verify-certificates':secure}
  useEffect(()=>{
    if(!file)return
    const progress=(e:Event)=>{const d=(e as CustomEvent).detail;if(d.uploadId===file.uploadId)update(d.bytes)}
    window.addEventListener('pve-upload',progress)
    return ()=>{window.removeEventListener('pve-upload',progress);void native('cancelUpload',{uploadId:file.uploadId}).catch(()=>{})}
  },[file])
  async function query(){
    work(true);warn('');choose('');unpack('');hash('')
    try{
      if(upload){
        const chosen=await native<Pick>('pickUpload')
        update(0);select(chosen);rename(chosen.filename)
      }else{
        const data=await api('/nodes/'+enc(r.node)+'/query-url-metadata','GET',source)
        inspect(data)
        const name=data.filename||''
        const compressed=content==='iso'&&name.match(/^(.+)\.(gz|lzo|zst|bz2)$/i)
        rename(compressed?compressed[1]:name)
        if(compressed)unpack(compressed[2].toLowerCase())
      }
    }catch(e){warn((e as Error).message)}finally{work(false)}
  }
  async function transfer(){
    const params={content,filename:target,...(algo?{checksum:checksum.trim(),'checksum-algorithm':algo}:{})}
    if(!upload){
      await run({title:'下载至 '+r.storage,path:base+'/download-url',params:{...params,...source,compression:content==='iso'&&compression||undefined},detail:r.node+' · '+target+(secure?'':'\n已关闭证书校验'),after})
      return
    }
    work(true);warn('')
    try{
      const upid=await native<string>('upload',{...params,uploadId:file?.uploadId,path:base+'/upload'})
      after()
      if(upid?.startsWith('UPID:'))open({kind:'task',node:taskNode(upid),upid})
      else toast('上传完成')
    }catch(e){warn((e as Error).message);select(undefined);update(0)}finally{work(false)}
  }
  const meta=upload?file:info
  return <Sheet title={(upload?'上传至 ':'下载至 ')+r.storage} onClose={()=>{if(!busy)close()}} footer={<>
    {busy&&file?<Button variant="danger" onClick={()=>void native('cancelUpload',{uploadId:file.uploadId})}>中止上传</Button>:<Button disabled={busy} onClick={close}>取消</Button>}
    <Button variant="primary" disabled={busy||!valid||demo} onClick={()=>void transfer()}>{upload?'上传':'下载'}</Button>
  </>}>
    <div className="stack">
      <small>{r.node} · {r.storage}</small>
      <Tabs items={types.map(value=>({value,label:kinds[value]}))} value={content} onChange={v=>{if(!busy){change(v);choose('');unpack('')}}}/>
      {!upload&&<>
        <Field label="文件地址"><input disabled={busy} type="url" placeholder="https://" value={url} onChange={e=>{address(e.target.value.trim());inspect(undefined);rename('');hash('');unpack('')}}/></Field>
        <label className="actions"><input type="checkbox" checked={secure} disabled={busy} onChange={e=>verify(e.target.checked)}/>验证目标站点证书</label>
      </>}
      <Button disabled={demo||busy||!upload&&!validUrl} onClick={query}>{upload?(file?'更换文件':'选择文件'):'查询文件信息'}</Button>
      {meta&&<Facts data={{大小:bytes(meta.size),类型:meta.mime??info?.mimetype}}/>}
      {busy&&file&&<><progress aria-label="上传进度" max={file.size} value={sent} style={{width:'100%'}}/><small>{bytes(sent)} / {bytes(file.size)} {sent===file.size?' · 等待服务器确认':''}</small></>}
      {(!upload||file)&&<>
        <Field label="目标文件名" hint={hints[content]}><input value={filename} disabled={busy} onChange={e=>rename(e.target.value)}/></Field>
        {content==='import'&&/\.img$/i.test(filename)&&<Field label="镜像格式" hint="仅追加扩展名，不转换文件格式"><select value={format} disabled={busy} onChange={e=>choose(e.target.value)}><option value="">请选择</option>{['raw','qcow2','vmdk'].map(f=><option key={f}>{f}</option>)}</select></Field>}
        {target&&target!==filename&&<small>{target}</small>}
        {!upload&&content==='iso'&&<Field label="下载后解压"><select value={compression} onChange={e=>unpack(e.target.value)}><option value="">不解压</option>{['gz','lzo','zst','bz2'].map(f=><option key={f}>{f}</option>)}</select></Field>}
        <Field label="文件校验"><select disabled={busy} value={algo} onChange={e=>{algorithm(e.target.value);hash('')}}><option value="">不校验</option>{Object.keys(hashLengths).reverse().map(a=><option key={a} value={a}>{a.toUpperCase()}</option>)}</select></Field>
        {algo&&<Field label="校验值" hint={checksumSize+' 位十六进制'}><input value={checksum} disabled={busy} onChange={e=>hash(e.target.value)}/></Field>}
      </>}
      <State error={error}/>
    </div>
  </Sheet>
}

export function Templates({r,close,after}:Props){
  const {run}=useApp()
  const path='/nodes/'+enc(r.node)
  const [term,search]=useState(''),[all,show]=useState(false),[chosen,pick]=useState<Item>()
  const [mode,select]=useState('list')
  const templates=useQuery<Item[]>(mode==='list'?path+'/aplinfo':'')
  const status=useQuery(path+'/status')
  const arch=status.data?.cpuinfo?.arch
  const rows=(templates.data||[]).filter(v=>(all||!arch||!v.architecture||v.architecture===arch)&&join(v.template,v.headline,v.section).toLowerCase().includes(term.toLowerCase()))
  return <Sheet title="容器模板" onClose={close}>
    <div className="stack">
      <Tabs value={mode} items={[{value:'list',label:'模板库'},{value:'oci',label:'OCI 镜像'}]} onChange={select}/>
      {mode==='list'?<>
        <input aria-label="搜索模板" type="search" placeholder="名称或发行版" value={term} onChange={e=>search(e.target.value)}/>
        <label className="actions"><input type="checkbox" checked={all} onChange={e=>show(e.target.checked)}/>所有架构 {arch?'· 本机 '+arch:''}</label>
        <State {...templates} empty={!rows.length} retry={templates.reload}/>
        <Group>{rows.map(v=><Row key={v.template} icon={Package} title={v.headline||v.template} sub={join(v.version,v.architecture,bytes(v.size))} onClick={()=>pick(v)}/>)}</Group>
        {chosen&&<Sheet title={chosen.package||chosen.template} onClose={()=>pick(undefined)} footer={<Button icon={Download} variant="primary" onClick={()=>void run({title:'下载到 '+r.storage,detail:chosen.template,path:path+'/aplinfo',params:{storage:r.storage,template:chosen.template},after})}>下载</Button>}>
          <div className="stack"><Facts data={{版本:chosen.version,架构:chosen.architecture,大小:bytes(chosen.size),文件:chosen.template}}/><p>{chosen.description||chosen.headline}</p></div>
        </Sheet>}
      </>:<Oci r={r} after={after}/>}
    </div>
  </Sheet>
}
function Oci({r,after}:Omit<Props,'close'>){
  const {run}=useApp()
  const [repo,write]=useState(''),[tag,version]=useState('latest'),[name,rename]=useState(''),[query,find]=useState('')
  const parsed=ociParts(repo)
  const ref=parsed?.repo
  const q=useQuery<string[]>(query?'/nodes/'+enc(r.node)+'/query-oci-repo-tags':'',{reference:query})
  return <>
    <Field label="镜像仓库" hint={repo&&!parsed?'检查仓库和标签格式':''}><input placeholder="docker.io/library/alpine" autoCapitalize="none" value={repo} onChange={e=>{write(e.target.value);find('');version(ociParts(e.target.value)?.tag||'latest')}}/></Field>
    <Button icon={Search} disabled={!ref||q.loading} onClick={()=>query===ref?q.reload():find(ref!)}>查询标签</Button>
    <State {...q} retry={q.reload}/>
    <Field label="标签"><input list="oci-tags" value={tag} onChange={e=>{if(parsed?.tag)write(ref!);version(e.target.value)}}/><datalist id="oci-tags">{q.data?.map(t=><option key={t}>{t}</option>)}</datalist></Field>
    <Field label="目标文件名"><input value={name} placeholder="自动命名" onChange={e=>rename(e.target.value)}/></Field>
    <Button variant="primary" disabled={!ref||!/^\w[\w.-]{0,127}$/.test(tag)} onClick={()=>void run({title:'拉取至 '+r.storage,detail:ref+':'+tag,path:resourcePath(r)+'/oci-registry-pull',params:{reference:ref+':'+tag,filename:name||undefined},after})}>拉取镜像</Button>
  </>
}
