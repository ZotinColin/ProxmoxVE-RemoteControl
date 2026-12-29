import {useState} from 'react'
import {Minus, Plus} from 'lucide-react'
import {Button,Field,Sheet,State,Tabs} from '../ui'
import {useApp,useCapabilities,useQuery,resourcePath,type Params,type Resource} from '../core'
import {storeContent,Check,MediaField,StorageField,submit,useStorage,type Config} from './fields'
import {Choice,DiskStoreField,Fold,Num,useDiskStores,type DiskStore} from './FormParts'
import {diskValue,nicValue,props,type Values} from './editorParams'
import {Network} from './FormParts'

type Slots={config:Config,initial:string,prefix?:string,start?:number,buses?:string[],onBus?:(v:string)=>void}
export function Slot({config,initial,prefix='',start=0,buses=['scsi','sata','virtio','ide'],onBus}:Slots){
  const [bus,set]=useState(initial)
  const max:Record<string,number>={ide:4,sata:6,scsi:31,virtio:16,mp:256,net:32}
  const choices=Array.from({length:max[bus]},(_,i)=>bus+i).filter(k=>config[k]==null)
  const first=choices.includes(bus+start)?bus+start:choices[0]
  return <div className="guest-pair">
    {buses.length>1&&<Choice name={prefix+'bus'} label="总线" initial={bus} choices={buses} onChange={b=>{set(b);onBus?.(b)}}/>}
    <Choice key={bus} name={prefix+'slot'} label="设备编号" choices={choices.length?choices:{'':'没有空闲位置'}} required initial={first}/>
  </div>
}
function IdMap({value,prefix:p}:{value?:string,prefix:string}){
  const [pass,set]=useState(value==='passthrough')
  const [rows,update]=useState((value&&value!=='passthrough'?value.split(';'):[]).map((v,i)=>({v,i})))
  return <Fold title="UID 与 GID 映射">
    <input type="hidden" name={p+'mapping'} value={pass?'pass':'yes'}/>
    <label className="guest-check"><input type="checkbox" checked={pass} onChange={e=>set(e.target.checked)}/>直接透传 ID</label>
    {pass?<small>容器和磁盘使用相同的用户、组标识。</small>:<>
      {rows.map(({i,v})=>{
        const [type,ct,host,count]=v.split(':')
        return <div key={i} className="guest-pair">
          <Choice name={p+'maptype.'+i} initial={type||'u'} label="类型" choices={{u:'UID',g:'GID'}}/>
          <Num name={p+'ct.'+i} label="容器 ID" initial={ct} required/>
          <Num name={p+'host.'+i} label="磁盘 ID" initial={host} required/>
          <Num name={p+'count.'+i} label="范围大小" initial={count||1} required min={1}/>
          <Button icon={Minus} onClick={()=>update(rows.filter(r=>r.i!==i))}>移除</Button>
        </div>
      })}
      <Button icon={Plus} onClick={()=>update([...rows,{i:(rows.at(-1)?.i??-1)+1,v:''}])}>添加映射</Button>
    </>}
  </Fold>
}

function ImageSource({node,prefix}:{node:string,prefix:string}){
  const content=useStorage(node)
  const stores=content.stores('import')
  const [choice,pick]=useState('')
  const storage=choice||stores[0]?.storage||''
  const query=useQuery<{format:string,volid:string}[]>(storeContent(node,storage),{content:'import'})
  const files=(query.data||[]).filter(f=>['qcow2','vmdk','raw'].includes(f.format))
  return <>
    <StorageField label="导入源" name={prefix+'src'} value={storage} onChange={pick} stores={stores}/>
    <State loading={content.loading||query.loading} error={content.error||query.error} retry={()=>{content.reload();query.reload()}}/>
    <Choice key={storage} label="磁盘镜像" name={prefix+'source'} required choices={{'':files.length?'选择镜像':'无 QCOW2、RAW 或 VMDK 镜像',...Object.fromEntries(files.map(f=>[f.volid,f.volid]))}}/>
  </>
}

type DiskProps={importDisk?:boolean,source?:string,vm:boolean,node:string,config:Config,stores:DiskStore[],prefix?:string,start?:number,initialBus?:string,raw?:string,slot?:string,root?:boolean,unprivileged?:boolean}
export function Drive({source,importDisk,vm,node,stores,config,prefix:p='',start,initialBus='scsi',raw,slot,root,unprivileged}:DiskProps){
  const [bus,set]=useState(slot?.replace(/\d+$/,'')||(vm?initialBus:'mp'))
  const d=props(raw,vm?'file':'volume')
  const bind=d.volume?.startsWith('/')
  const [importing,toggle]=useState(!!source||!!importDisk)
  const targets=importing?stores.filter(s=>!s.select_existing):stores
  const [chosen,setStore]=useState<DiskStore>()
  const store=raw?stores.find(s=>d.volume?.startsWith(s.storage+':')):chosen||stores[0]
  const quota=!bind&&!unprivileged&&!['zfs','zfspool'].includes(store?.type||'')
  const field=(k:string,label:string,choices?:string[]|Record<string,string>)=><Choice key={k} name={p+'disk.'+k} label={label} initial={d[k]} choices={choices}/>
  return <>
    {!slot&&!root&&<Slot config={config} prefix={p} start={start} initial={bus} buses={vm?config.arch==='aarch64'?['scsi','sata','virtio']:undefined:['mp']} onBus={set}/>}
    {!raw&&<>
      {vm&&!source&&!importDisk&&<Tabs value={importing?'image':'new'} items={[{value:'new',label:'空白磁盘'},{value:'image',label:'导入镜像'}]} onChange={k=>{toggle(k==='image');setStore(undefined)}}/>}
      {source?<input type="hidden" name={p+'source'} value={source}/>:importing&&<ImageSource node={node} prefix={p}/>}
      <DiskStoreField key={String(importing)} vm={vm} stores={targets} prefix={p} existing={!importing} node={node} onStore={setStore}/>
      {!importing&&!store?.select_existing&&<Num label="容量 (GiB)" name={p+'size'} step={0.001} min={0.001} initial={vm?32:8} required/>}
    </>}
    {!vm&&!root&&<Field label="挂载路径"><input name={p+'disk.mp'} defaultValue={d.mp} pattern="/[^,]+" required placeholder="/mnt/data"/></Field>}
    <Fold title={vm?'缓存、I/O 与备份':'挂载与备份设置'}>
      <div className="guest-pair">
        {vm?<>
          {field('cache','缓存',['','none','writethrough','writeback','unsafe','directsync'])}
          {field('discard','Discard',{'':'默认',on:'开启',ignore:'忽略'})}
          {field('aio','异步 I/O',['','native','threads','io_uring'])}
          {(bus==='virtio'||bus==='scsi'&&config.scsihw==='virtio-scsi-single')&&field('iothread','IO 线程')}
          {bus!=='virtio'&&field('ssd','模拟 SSD')}
        </>:<>
          {quota&&field('quota','配额')}
          {!bind&&field('acl','ACL')}
          {!root&&field('keepattrs','保留挂载目录权限与所有者')}
        </>}
        {!root&&(!vm||bus==='scsi'||bus==='virtio')&&field('ro','只读')}
        {!bind&&!root&&field('backup','纳入备份')}
        {!bind&&field('replicate','纳入复制')}
      </div>
      {!vm&&<>
        <input type="hidden" name={p+'mounts'} value="1"/>
        <div className="guest-pair">{['discard','lazytime','noatime','nodev','noexec','nosuid'].map(k=>
          <Check key={k} name={p+'opt.'+k} checked={d.mountoptions?.split(';').includes(k)}>{k}</Check>)}</div>
      </>}
    </Fold>
    {!vm&&<IdMap prefix={p} value={d.idmap}/>}
    {vm&&<Fold title="读写限速与突发">
      {['mbps','iops'].map(unit=><div key={unit} className="stack">
        <strong>{unit==='mbps'?'带宽 (MB/s)':'IOPS'}</strong>
        <div className="guest-pair">{['','_max','_max_length'].flatMap((suffix,i)=>['rd','wr'].map((direction,j)=>{
          const k=unit==='mbps'&&i===2?'bps_'+direction+'_max_length':unit+'_'+direction+suffix
          return <Num key={k} label={(j?'写入':'读取')+['上限','突发上限','突发秒数'][i]} name={p+'disk.'+k} step={unit==='mbps'&&i!==2?'any':1} initial={d[k]}/>
        }))}</div>
      </div>)}
    </Fold>}
  </>
}
type Save=(title:string,params:Params,danger?:boolean,detail?:string)=>void
type DeviceProps={r:Resource,c:Config,save:Save,importDisk?:boolean,close:()=>void,cloud?:boolean,disk?:string}
export function Device({r,c,save,close,cloud,disk,importDisk}:DeviceProps){
  const vm=r.type==='qemu',node=r.node
  const {stores,error,reload}=useDiskStores(node,vm)
  const {can}=useCapabilities()
  const choices:Record<string,string>={}
  if(can('/vms/'+r.vmid,'VM.Config.Disk'))choices.disk=vm?'磁盘':'挂载点'
  if(can('/vms/'+r.vmid,'VM.Config.Network'))choices.net='网卡'
  if(vm&&can('/vms/'+r.vmid,'VM.Config.CDROM'))choices.cd='光驱'
  const [kind,set]=useState(cloud?'cloud':Object.keys(choices)[0])
  const [medium,media]=useState('iso')
  const content=useStorage(node)
  const unused=!!disk?.startsWith('unused')
  const attach=(v:Values)=>{
    const key=disk&&!unused?disk:v.slot
    const val=kind==='disk'?diskValue(vm,v,disk?String(c[disk]):''):kind==='net'?nicValue(vm,'',v):
      kind==='cloud'?v.storage+':cloudinit':(medium==='iso'?v.media:medium)+',media=cdrom'
    const importing=kind==='disk'&&!!v.source
    save((importing?'导入磁盘到 ':disk&&!unused?'修改 ':'添加 ')+key,{[key]:val},false,importing?val:undefined)
  }
  return <Sheet title={importDisk?'导入磁盘':cloud?'挂载 Cloud-Init':disk?(unused?'重新挂载 ':'编辑 ')+disk:'添加设备'} onClose={close}>
    <form className="stack" onSubmit={submit(attach)}>
      {!cloud&&!disk&&!importDisk&&<Choice label="设备" name="kind" initial={kind} choices={choices} onChange={set}/>}
      {kind==='disk'?<>
        <State error={error} retry={reload}/>
        <Drive importDisk={importDisk} vm={vm} node={node} stores={stores} config={c} raw={disk?String(c[disk]):undefined}
          slot={unused?undefined:disk} unprivileged={!!Number(c.unprivileged)} root={disk==='rootfs'}/>
      </>:kind==='net'?<>
        <Slot initial="net" config={c} buses={['net']}/><Network vm={vm} node={node} index={Array.from({length:32},(_,i)=>i).find(i=>!c['net'+i])}/>
      </>:<>
        <Slot initial={c.arch==='aarch64'?'scsi':'ide'} config={c} buses={c.arch==='aarch64'?['sata','scsi']:['ide','sata','scsi']}/>
        {cloud?<StorageField label="存储" stores={stores}/>:<>
          <Choice label="介质" name="sourceType" choices={{iso:'ISO 镜像',none:'空驱动器',cdrom:'物理光驱'}} onChange={media}/>
          {medium==='iso'&&<MediaField node={node} vm stores={content.stores('iso')}/>}
        </>}
      </>}
      <Button type="submit" variant="primary">保存</Button>
    </form>
  </Sheet>
}
export function Reassign({r,c,disk,close,done}:{r:Resource,c:Config,disk:string,close:()=>void,done:()=>void}){
  const {resources,run}=useApp()
  const guests=resources.filter(g=>g.type===r.type&&g.node===r.node&&g.vmid!==r.vmid&&!g.template)
  const [id,set]=useState('')
  const target=guests.find(g=>String(g.vmid)===id)
  const config=useQuery<Config>(target?resourcePath(target)+'/config':'')
  const vm=r.type==='qemu'
  return <Sheet title={'改派 '+disk} onClose={close}>
    <form className="stack" onSubmit={submit(v=>{
      if(!target||!config.data)return
      void run({title:'改派 '+disk+' 到 '+id,detail:'原实例将失去该卷。新位置 '+v.slot,danger:true,verify:String(r.vmid),
        path:resourcePath(r)+(vm?'/move_disk':'/move_volume'),params:{[vm?'disk':'volume']:disk,'target-vmid':id,
          [vm?'target-disk':'target-volume']:v.slot,digest:c.digest,'target-digest':config.data.digest},after:done})
    })}>
      <Choice label="目标实例" name="id" required initial="" choices={{'':'选择同节点实例',...Object.fromEntries(guests.map(g=>[String(g.vmid),g.vmid+' · '+(g.name||g.type)]))}} onChange={set}/>
      <State {...config} retry={config.reload}/>
      {config.data&&<Slot key={id} initial={vm?'scsi':'mp'} config={config.data} buses={vm?undefined:['mp']}/>}
      <Button type="submit" variant="primary" disabled={!config.data}>改派</Button>
    </form>
  </Sheet>
}
