import {useState} from 'react'
import {api,bytes,enc,resourcePath,useApp,useCapabilities,useQuery} from '../core'
import {Button,Field,Sheet,State,Tabs} from '../ui'
import {BridgeField,Check,NextId,nodePath,StorageField,storeContent,submit,useStorage,type Config,type Volume} from './fields'
import {Choice,controllers,DiskStoreField,Fold,Num,Pool,systems,useDiskStores} from './FormParts'
import {diskValue,models} from './editorParams'
import {Drive} from './Drives'
import {importLayout,importParams,importWarnings,type ImportMetadata} from './importParams'

type ImportProps={node:string,volume:string,format?:string,close:()=>void,after:()=>void}

export function ImportGuest(props:ImportProps){
  const {node,volume,format,close}=props
  const image=['qcow2','raw','vmdk'].includes((format||volume.split('.').pop()||'').toLowerCase())
  const split=volume.indexOf(':')
  const path=nodePath(node)+'/storage/'+enc(volume.slice(0,split))+'/import-metadata'
  const q=useQuery<ImportMetadata>(image?'':path,{volume:volume.slice(split+1)})
  return <Sheet title={image?'导入磁盘镜像':'导入虚拟机'} onClose={close}>
    <div className="stack">
      <div className="guest-summary"><strong>{node}</strong><small>{volume}</small></div>
      {image?<Attach {...props}/>:<>
        <State {...q} retry={q.reload}/>
        {q.data&&(q.data.type==='vm'?<Wizard {...props} source={q.data}/>:<p>不支持的客体类型 · {q.data.type}</p>)}
      </>}
    </div>
  </Sheet>
}

function Attach({node,volume,close,after}:ImportProps){
  const {run,resources}=useApp()
  const {can}=useCapabilities()
  const vms=resources.filter(r=>r.node===node&&r.type==='qemu'&&!r.template&&can('/vms/'+r.vmid,'VM.Config.Disk'))
  const [id,set]=useState('')
  const vm=vms.find(r=>String(r.vmid)===id)
  const path=vm?resourcePath(vm)+'/config':''
  const q=useQuery<Config>(path)
  const disk=useDiskStores(node,true)
  return <form className="stack" onSubmit={submit(v=>{
    if(!q.data||!vm)return
    const drive=diskValue(true,v)
    void run({title:'将磁盘导入 '+id,detail:v.slot+' · '+drive,params:{[v.slot]:drive,digest:q.data.digest},path,after:()=>{close();after()}})
  })}>
    <Choice label="目标虚拟机" name="vmid" required initial="" onChange={set} choices={{'':'选择同节点虚拟机',...Object.fromEntries(vms.map(r=>[r.vmid,r.vmid+' · '+(r.name||node)]))}}/>
    <State loading={q.loading||disk.loading} error={q.error||disk.error} retry={()=>{q.reload();disk.reload()}}/>
    {q.data&&<Drive key={id} vm node={node} config={q.data} source={volume} stores={disk.stores}/>}
    <Button type="submit" disabled={!vm||!q.data||q.loading} variant="primary">导入磁盘</Button>
  </form>
}

function Cd({node,id}:{node:string,id:string}){
  const storage=useStorage(node)
  const stores=storage.stores('iso')
  const [mode,choose]=useState('empty')
  const [store,set]=useState('')
  const selected=store||stores[0]?.storage||''
  const list=useQuery<Volume[]>(mode==='iso'?storeContent(node,selected):'',{content:'iso'})
  return <div className="stack">
    <Choice label={id+' · 光驱'} name={id+'.mode'} choices={{empty:'空置',iso:'挂载 ISO',skip:'移除光驱'}} onChange={choose}/>
    {mode==='iso'&&<>
      <StorageField label="ISO 存储" stores={stores} value={selected} onChange={set} name={id+'.store'}/>
      <State {...list} retry={list.reload}/>
      <Choice key={selected} label="镜像" name={id+'.iso'} required choices={{'':'选择镜像',...Object.fromEntries((list.data||[]).map(f=>[f.volid,f.volid]))}}/>
    </>}
  </div>
}

function Wizard({source:m,node,volume,after,close}:ImportProps&{source:ImportMetadata}){
  const args=m['create-args']
  const {run,toast}=useApp()
  const disk=useDiskStores(node,true)
  const targets=disk.stores.filter(s=>!s.select_existing)
  const [section,set]=useState('general')
  const [os,setOs]=useState(String(args.ostype||'other'))
  const [prepare,toggle]=useState(os.startsWith('w')&&args.bios==='ovmf')
  const [live,switchLive]=useState(false)
  const {mapping,cd}=importLayout(m,prepare,os.startsWith('w'))
  const warnings=importWarnings(m)
  const disks=Object.entries(m.disks||{})
  const nets=Object.entries(m.net||{})
  const ova=m.warnings?.some(w=>w.type==='ova-needs-extracting')||/\.ova$/i.test(volume)
  const controller=prepare?'virtio-scsi-single':String(args.scsihw||'')
  const cpus=useQuery<{name:string}[]>(nodePath(node)+'/capabilities/qemu/cpu')
  const sections=[{value:'general',label:'基本信息'},{value:'disk',label:'磁盘与光驱'},{value:'net',label:'网络'}]
  const index=sections.findIndex(s=>s.value===section)
  return <form className="stack guest-wizard" noValidate onSubmit={e=>{
    e.preventDefault()
    const form=e.currentTarget
    const invalid=Array.from(form.querySelectorAll<HTMLInputElement|HTMLSelectElement>('input,select')).find(i=>!i.validity.valid&&(index===2||i.closest('[data-section]')?.getAttribute('data-section')===section))
    if(invalid){
      set(invalid.closest('[data-section]')?.getAttribute('data-section')||'general')
      invalid.closest('details')?.setAttribute('open','')
      requestAnimationFrame(()=>invalid.reportValidity())
      return
    }
    if(index<2){set(sections[index+1].value);return}
    const v=Object.fromEntries(new FormData(form)) as Record<string,string>
    const params=importParams(m,v,{mapping,cd})
    if(disks.length&&!disks.some(([id])=>v[id+'.enabled'])){toast('至少选择一个磁盘');set('disk');return}
    const detail=[volume,...warnings,live?'在线导入失败可能丢失导入后的新数据。':'',...Object.entries(params).map(([key,value])=>key+' · '+value)].filter(Boolean).join('\n')
    void run({title:'导入虚拟机 '+v.vmid,path:nodePath(node)+'/qemu',detail,params,danger:live||!!warnings.length,
      preflight:async()=>{await api('/cluster/nextid','GET',{vmid:v.vmid})},after:()=>{close();after()}})
  }}>
    <Tabs items={sections} value={section} onChange={set}/>
    <State {...disk} retry={disk.reload}/>
    <div className="stack" hidden={section!=='general'} data-section="general">
      {!!warnings.length&&<div className="guest-checks">{warnings.map((w,i)=><div className="danger-text" key={i}>{w}</div>)}</div>}
      <div className="guest-pair">
        <NextId/>
        <Field label="名称"><input name="name" defaultValue={String(args.name||'')} autoCapitalize="none"/></Field>
      </div>
      <Choice label="操作系统" name="ostype" initial={os} choices={systems} onChange={setOs}/>
      <DiskStoreField vm stores={targets} node={node}/>
      {ova&&<StorageField name="import-working-storage" label="解压工作存储" optional="沿用导入源" stores={targets}/>}
      <Fold title="资源与处理器">
        <Pool/>
        <Choice name="cpu" label="CPU 型号" initial={String(args.cpu||'')} choices={['',...(cpus.data||[]).map(c=>c.name)]}/>
        <div className="guest-pair">
          <Num name="sockets" label="插槽" initial={Number(args.sockets||1)} min={1} max={16} required/>
          <Num name="cores" label="每插槽核心" initial={Number(args.cores||1)} min={1} required/>
        </div>
        <Num name="memory" label="内存 (MiB)" initial={Number(args.memory||512)} min={16} required/>
      </Fold>
      <label className="guest-check"><input type="checkbox" name="live" checked={live} onChange={e=>switchLive(e.target.checked)}/>在线导入并启动</label>
      {live&&<small className="danger-text">源实例应先关机。在线导入失败可能丢失启动后写入的新数据。</small>}
    </div>
    <div className="stack" hidden={section!=='disk'} data-section="disk">
      <label className="guest-check"><input type="checkbox" checked={prepare} onChange={e=>toggle(e.target.checked)}/>准备 VirtIO-SCSI 驱动</label>
      {prepare&&<small>先将 SCSI 磁盘接到可用的 SATA 接口，安装驱动后再切换。</small>}
      <Choice key={String(prepare)} name="scsihw" label="SCSI 控制器" initial={controller} choices={['',...controllers]}/>
      {disks.map(([id,d])=><div key={id} className="guest-summary">
        <Check name={id+'.enabled'} checked>{id}{mapping[id]!==id?' → '+mapping[id]:''} · {typeof d==='object'&&d.size?bytes(d.size):'自动'}</Check>
        <small>{typeof d==='string'?d:d.volid}</small>
        {prepare&&id.startsWith('scsi')&&id===mapping[id]&&<small className="danger-text">SATA 槽位已满，将保留 SCSI 接口。</small>}
        <DiskStoreField vm node={node} prefix={id+'.'} stores={targets} optional="沿用默认存储与格式"/>
      </div>)}
      {cd.map(id=><Cd node={node} key={id} id={id}/>)}
    </div>
    <div className="stack" hidden={section!=='net'} data-section="net">
      {!nets.length?<p>未识别到网卡</p>:<>
        <BridgeField node={node}/>
        <Check name="unique" checked>重新生成 MAC 地址</Check>
        {nets.map(([id,nic])=><div className="guest-summary" key={id}>
          <Check name={id+'.enabled'} checked>{id} · {nic.macaddr||'自动'}</Check>
          <Choice name={id+'.model'} label="型号" initial={nic.model||'virtio'} choices={models}/>
          <BridgeField node={node} name={id+'.bridge'} optional="沿用默认网桥" initial=""/>
        </div>)}
      </>}
    </div>
    <div className="guest-pair">
      <Button disabled={!index} onClick={()=>set(sections[index-1].value)}>上一步</Button>
      <Button type="submit" variant="primary" disabled={disk.loading}>{index===2?'核对最终配置':'下一步'}</Button>
    </div>
  </form>
}
