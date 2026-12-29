import {useState, type ReactNode} from 'react'
import {FileUp} from 'lucide-react'
import {native,useApp,useQuery} from '../core'
import {Button,Field,State} from '../ui'
import {Check, BridgeField, StorageField, nodePath, type Config, type Store} from './fields'
import {models,props,validKeys} from './editorParams'

export function Fold({title,children,open=false}:{title:string,children:ReactNode,open?:boolean}) {
  return <details className="guest-fold" open={open}><summary>{title}</summary><div className="stack">{children}</div></details>
}
export const bool={'':'默认',1:'开启',0:'关闭'}
export const bios={seabios:'SeaBIOS',ovmf:'OVMF（UEFI）'}
export const controllers=['virtio-scsi-single','virtio-scsi-pci','lsi','lsi53c810','megasas','pvscsi']
export const systems={l26:'Linux 2.6 或更新版本',l24:'Linux 2.4',win11:'Windows 11 / Server 2022、2025',win10:'Windows 10 / Server 2016、2019',win8:'Windows 8 / Server 2012',win7:'Windows 7 / Server 2008 R2',wvista:'Windows Vista',w2k8:'Windows Server 2008',w2k3:'Windows Server 2003',wxp:'Windows XP',w2k:'Windows 2000',solaris:'Solaris',other:'其他'}
export const displays=['std','virtio','virtio-gl','qxl','qxl2','qxl3','qxl4','vmware','cirrus','serial0','serial1','serial2','serial3','none']
type Base={label:string,name:string,initial?:string|number,required?:boolean,hint?:string}
export function Choice({label,name,initial,choices=bool,hint,required,onChange}:Base&{choices?:string[]|Record<string,string>,onChange?:(s:string)=>void}){
  const map=Array.isArray(choices)?Object.fromEntries(choices.map(k=>[k,k||'默认'])):choices
  return <Field label={label} hint={hint}><select name={name} defaultValue={initial??('' in map?'':undefined)} required={required} onChange={e=>onChange?.(e.target.value)}>
    {initial!=null&&!(initial in map)&&<option value={initial}>{initial}</option>}
    {Object.entries(map).map(([key,title])=><option key={key} value={key}>{title}</option>)}
  </select></Field>
}
export function Num({label,name,initial,min=0,max,hint,required,step=1,placeholder}:Base&{min?:number,max?:number,step?:number|string,placeholder?:string}){
  return <Field label={label} hint={hint}><input name={name} type="number" inputMode={step===1?'numeric':'decimal'} min={min} max={max} step={step} required={required} placeholder={placeholder} defaultValue={initial}/></Field>
}
export function Pool(){
  const q=useQuery<{poolid:string}[]>('/pools')
  return <Choice name="pool" label="资源池" choices={{'':'不指定',...Object.fromEntries((q.data||[]).map(p=>[p.poolid,p.poolid]))}}/>
}
export function Tags({value}:{value?:string|number}){
  const {resources}=useApp()
  const [text,set]=useState(String(value||''))
  const tags=new Set(resources.flatMap(r=>String(r.tags||'').split(';')).filter(Boolean))
  const active=text.split(/[;,\s]+/)
  return <div className="stack">
    <Field label="标签" hint="使用分号分隔"><input name="tags" value={text} onChange={e=>set(e.target.value)} autoCapitalize="none"/></Field>
    {!!tags.size&&<div className="actions">{[...tags].slice(0,24).map(t=><Button key={t} aria-pressed={active.includes(t)} variant={active.includes(t)?'primary':'soft'}
      onClick={()=>set((active.includes(t)?active.filter(k=>k!==t):[...active,t]).filter(Boolean).join(';'))}>{t}</Button>)}</div>}
  </div>
}
export function Startup({initial}:{initial?:string|number}){
  const s=props(initial,'order')
  return <Fold title="启动次序与关机超时">
    <Num label="启动次序" name="startup.order" initial={s.order}/>
    <div className="guest-pair"><Num label="启动延迟（秒）" name="startup.up" initial={s.up}/><Num label="关机超时（秒）" name="startup.down" initial={s.down}/></div>
  </Fold>
}
export function Keys({initial='',name='keys'}:{initial?:string,name?:string}){
  const {toast}=useApp()
  const [value,set]=useState(initial)
  const load=async()=>{
    try {
      const key=await native<string>('readText',{limit:65536})
      if(!key)return
      if(!validKeys(key)){toast('请选择 OpenSSH 公钥文件');return}
      set([value.trim(),key.trim()].filter(Boolean).join('\n'))
    }catch(e){toast((e as Error).message)}
  }
  return <div className="stack"><Field label="SSH 公钥" hint="每行一条 OpenSSH 公钥">
    <textarea name={name} rows={3} value={value} onChange={e=>set(e.target.value)} autoCapitalize="none" spellCheck={false}/></Field>
    {!validKeys(value)&&<small className="danger-text">请检查公钥类型和内容</small>}
    <Button icon={FileUp} onClick={()=>void load()}>从文件读取公钥</Button>
  </div>
}
export type DiskStore=Store&{formats?:{supported:string[],default:string},select_existing?:number}
export function useDiskStores(node:string,vm:boolean){
  const q=useQuery<DiskStore[]>(node?nodePath(node)+'/storage':'',{format:true,content:vm?'images':'rootdir'})
  return {...q,stores:(q.data||[]).filter(s=>s.active!==0&&s.content?.split(',').some(t=>(vm?['images','vm-vol']:['rootdir','ct-vol']).includes(t)))}
}
export function DiskStoreField({node,vm,stores,prefix='',existing=false,optional,onStore}:{onStore?:(s:DiskStore)=>void,node:string,vm:boolean,stores:DiskStore[],prefix?:string,existing?:boolean,optional?:string}){
  const [choice,set]=useState<string>()
  const volume=choice??(optional?'':stores[0]?.storage||'')
  const store=stores.find(s=>s.storage===volume)
  const list=useQuery<{volid:string}[]>(store?.select_existing&&existing?nodePath(node)+'/storage/'+encodeURIComponent(volume)+'/content':'',{content:'images'})
  return <>
    <StorageField label="目标存储" stores={stores} value={volume} name={prefix+'storage'} onChange={value=>{set(value);const item=stores.find(s=>s.storage===value);if(item)onStore?.(item)}} optional={optional}/>
    {vm&&store?.formats&&!store.select_existing&&<Choice key={volume} name={prefix+'format'} label="磁盘格式" choices={store.formats.supported} initial={store.formats.default}/>}
    {!!store?.select_existing&&existing&&<>
      <State {...list} retry={list.reload}/>
      <Choice required name={prefix+'existing'} label="已有磁盘" choices={{'':'选择磁盘',...Object.fromEntries((list.data||[]).map(d=>[d.volid,d.volid]))}}/>
    </>}
  </>
}
export function Compute({vm,node,c={},arch,cpuAllowed=true,memoryAllowed=true}:{vm:boolean,node:string,c?:Config,arch?:string,cpuAllowed?:boolean,memoryAllowed?:boolean}){
  const cpu=props(c.cpu,'cputype')
  const host=useApp().resources.find(n=>n.type==='node'&&n.node===node)
  const hostArch=host?.['host-arch']||'x86_64'
  const emulated=arch&&arch!==hostArch||c.kvm===0
  const [sockets,socket]=useState(String(c.sockets||1)),[cores,core]=useState(String(c.cores|| (vm?2:'')))
  const models=useQuery<{name:string,custom?:number}[]>(vm?nodePath(node)+'/capabilities/qemu/cpu':'',{arch})
  const flags=useQuery<{name:string}[]>(vm?nodePath(node)+'/capabilities/qemu/cpu-flags':'',{arch,accel:emulated?'tcg':'kvm'})
  const active=Object.fromEntries((cpu.flags||'').split(';').filter(Boolean).map(f=>[f.slice(1),f[0]]))
  const names=[...new Set([...Object.keys(active),...(flags.data||[]).map(f=>f.name)])]
  const choices=[...new Set([arch==='aarch64'?emulated?'max':'host':'x86-64-v2-AES',...(!emulated?['host']:[]),...(models.data||[]).map(m=>m.custom&&!m.name.startsWith('custom-')?'custom-'+m.name:m.name)])]
  return <>
    <div className="guest-pair">
      {cpuAllowed&&vm&&<Field label="CPU 插槽"><input type="number" required min={1} max={16} name="sockets" value={sockets} onChange={e=>socket(e.target.value)}/></Field>}
      {cpuAllowed&&<Field label={vm?'每插槽核心':'CPU 核心'}><input name="cores" type="number" min={1} required={vm} placeholder="不限" value={cores} onChange={e=>core(e.target.value)}/></Field>}
      {memoryAllowed&&<Num label="内存 (MiB)" name="memory" min={16} initial={props(c.memory,'current').current||(vm?4096:512)} required/>}
      {memoryAllowed&&!vm&&<Num label="交换空间 (MiB)" name="swap" initial={c.swap??512}/>}
    </div>
    {cpuAllowed&&vm&&<Choice label={'CPU 型号 · 共 '+Number(sockets||0)*Number(cores||0)+' 核'} choices={choices} name="cpu" initial={cpu.cputype|| (c.memory?'kvm64':choices[0])}/>}
    {cpuAllowed&&<Fold title="CPU 限额与调度">
      <div className="guest-pair">
        <Num name="cpulimit" label="上限（核）" initial={c.cpulimit} max={vm?128:8192} step="any" placeholder="0 不限"/>
        <Num name="cpuunits" label="权重" min={vm?1:0} max={vm?262144:500000} initial={c.cpuunits} placeholder="100（v2）"/>
        {vm&&<><Num name="vcpus" label="在线 vCPU" min={1} max={+sockets*+cores} initial={c.vcpus}/><Choice label="NUMA" name="numa" initial={c.numa}/></>}
      </div>
      {vm&&<Field label="CPU 亲和性" hint="留空使用所有核心，例如 0-3,6"><input name="affinity" defaultValue={c.affinity} autoCapitalize="none"/></Field>}
    </Fold>}
    {memoryAllowed&&vm&&<Fold title="内存气球、份额与 KSM"><Num name="balloon" label="最小内存 (MiB)" hint="0 禁用气球，留空使用默认值" initial={c.balloon}/>
        <Num name="shares" label="内存份额" initial={c.shares} max={50000}/><Choice label="允许 KSM 去重" name="allow-ksm" initial={c['allow-ksm']}/>
    </Fold>}
    {cpuAllowed&&vm&&<Fold title="CPU 标志">
        <State error={flags.error} retry={flags.reload} empty={!flags.loading&&!names.length}/>
        <div className="guest-pair">{names.map(k=><Choice key={k} name={'flag.'+k} label={k} initial={active[k]} choices={{'':'默认','+':'启用','-':'禁用'}}/>)}</div>
    </Fold>}
  </>
}
export function Addresses({initial,prefix='',cloud=false}:{initial:Record<string,string>,prefix?:string,cloud?:boolean}){
  return <>{['','6'].map(s=><Ip key={s} suffix={s} initial={initial} prefix={prefix} cloud={cloud}/>)}</>
}
function Ip({initial:v,suffix:s,prefix:p,cloud}:{suffix:string,initial:Record<string,string>,prefix:string,cloud:boolean}){
  const val=v['ip'+s]
  const mode=val?.includes('/')?'static':val??(!cloud&&!s&&!Object.keys(v).length?'dhcp':'')
  const [fixed,set]=useState(mode==='static')
  const family=s?'IPv6':'IPv4'
  return <>
    <Choice label={family} name={p+'mode'+s} initial={mode} choices={{'':'不指定',dhcp:'DHCP',static:'静态地址',...(s?{auto:'SLAAC'}:{}),...(!cloud?{manual:'手动配置'}:{})}} onChange={v=>set(v==='static')}/>
    {fixed&&<div className="guest-pair"><Field label="地址 / CIDR"><input name={p+'ip'+s} required autoCapitalize="none" pattern={s?'[a-fA-F0-9:]+/[0-9]+':'[0-9.]+/[0-9]+'} defaultValue={mode==='static'?val:''}/></Field>
      <Field label="网关"><input name={p+'gw'+s} defaultValue={v['gw'+s]} autoCapitalize="none"/></Field></div>}
  </>
}
export function Network({node,vm,raw='',index=0,windows=false}:{node:string,vm:boolean,raw?:string,index?:number,windows?:boolean}) {
  const n=props(raw,'model')
  const [model,set]=useState(n.model||models.find(k=>n[k])||(windows?'e1000':'virtio'))
  return <>
    <BridgeField node={node} optional={vm?'用户模式网络':'不连接网桥'} initial={raw?n.bridge||'':undefined}/>
    <div className="guest-pair">
      {vm?<Choice label="型号" name="model" choices={models} initial={model} onChange={set}/>:<Field label="接口名"><input name="iface" required defaultValue={n.name||'eth'+index} autoCapitalize="none"/></Field>}
      <Num label="VLAN 标签" name="tag" min={1} max={4094} initial={n.tag}/>
      <Check name="firewall" checked={raw?n.firewall==='1':true}>网卡防火墙</Check><Check name="link_down" checked={n.link_down==='1'}>断开连接</Check>
    </div>
    {!vm&&<Addresses initial={n}/>}
    <Fold title="MAC 地址、MTU 与性能">
      <Field label="MAC 地址"><input name="mac" pattern="([0-9a-fA-F]{2}:){5}[0-9a-fA-F]{2}" placeholder="自动分配" defaultValue={n.macaddr||n[model]||n.hwaddr}/></Field>
      <div className="guest-pair">
        <Num label="限速 (MB/s)" name="rate" step="any" placeholder="不限" initial={n.rate}/>
        {(!vm||model==='virtio')&&<Num label="MTU" name="mtu" min={vm?1:64} max={65520} placeholder={vm?'1 跟随网桥':'跟随网桥'} initial={n.mtu}/>}
        {vm&&model==='virtio'&&<Num label="多队列" min={1} max={64} name="queues" initial={n.queues}/>}
        {!vm&&<Choice name="host-managed" label="宿主管理" initial={n['host-managed']}/>}
      </div>
    </Fold>
  </>
}
