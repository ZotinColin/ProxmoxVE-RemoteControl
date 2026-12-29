import {useState} from 'react'
import {ArrowDown, ArrowUp} from 'lucide-react'
import {enc,useQuery, type Params} from '../core'
import {Button, Field, Group, Sheet, State, Tabs} from '../ui'
import {Check, nodePath, submit, type Config} from './fields'
import {Choice,Fold} from './FormParts'
import {props,propString,subset} from './editorParams'
import {bootDevices, freeSlot, passthroughValue} from './params'

type Props={
  config:Config, close:()=>void, save:(title:string,params:Params,danger?:boolean,detail?:string)=>void
}
export const passthroughRisk='虚拟机将直接访问主机设备，可能限制迁移。直通管理网卡或存储控制器可能使节点失联或数据不可用。'

export function BootOrder({config,close,save,advanced}:Props&{advanced:()=>void}) {
  const {all,enabled}=bootDevices(config)
  const [order,set]=useState(enabled)
  const value='order='+order.join(';')
  function move(i:number,delta:number) {
    const next=[...order]
    next.splice(i+delta,0,...next.splice(i,1))
    set(next)
  }
  function commit() {
    save('修改启动顺序',{boot:value},true,order.length?order.join(' → ')+'\n未勾选的设备将不参与引导。':'没有启用任何设备，虚拟机可能无法启动。')
  }
  const rows=[...order,...all.filter(k=>!order.includes(k))]
  return <Sheet title="启动顺序" onClose={close} footer={<>
    <Button onClick={advanced}>原始参数</Button>
    <Button variant="primary" disabled={!all.length||value===config.boot} onClick={commit}>保存</Button>
  </>}>
    <div className="stack">
      {!config.boot&&<small>当前使用系统默认顺序，保存后按下方勾选顺序启动。</small>}
      {config.bios==='ovmf'&&!config.rng0&&order.some(k=>k.startsWith('net'))&&<p className="danger-text">OVMF 网络引导建议添加 VirtIO RNG。</p>}
      {!order.length&&<p className="danger-text">没有启用启动设备，虚拟机可能无法启动。</p>}
      <Group>{rows.map((key,i)=>{
        const active=i<order.length
        return <div key={key} className="row guest-boot">
          <label><input type="checkbox" checked={active} onChange={()=>set(active?order.filter(k=>k!==key):[...order,key])}/>
            <span className="row-copy">{active?(i+1)+'. '+key:key}<small>{config[key]}</small></span>
          </label>
          {active&&<>
            <Button icon={ArrowUp} variant="plain" aria-label={'上移 '+key} disabled={!i} onClick={()=>move(i,-1)}/>
            <Button icon={ArrowDown} variant="plain" aria-label={'下移 '+key} disabled={i===order.length-1} onClick={()=>move(i,1)}/>
          </>}
        </div>
      })}</Group>
    </div>
  </Sheet>
}

type CheckResult={severity:string,message:string}
type Device={
  id:string, device_name?:string, vendor_name?:string, iommugroup?:number, description?:string, map?:string[],
  checks?:CheckResult[],error?:CheckResult[],busnum?:number,usbpath?:string,class?:number,product?:string,
  manufacturer?:string,serial?:string,vendid?:string,prodid?:string
}
type Option={id:string,title:string,sub:string,warning?:string,disabled?:boolean}
const line=(...v:unknown[])=>v.filter(Boolean).join(' · ')

function options(rows:Device[],node:string,pci:boolean,mapped:boolean,port:boolean):Option[] {
  if(mapped)return rows.map(d=>{
    const issues=d.checks||d.error||[]
    const local=d.map?.find(v=>v.split(',').includes('node='+node))
    return {id:d.id,title:d.id,sub:line(d.description,local),
      warning:issues.map(check=>check.message).join(' '),disabled:issues.some(check=>check.severity==='error')}
  })
  if(pci)return rows.map(d=>({
    id:d.id,title:d.device_name||d.id,sub:line(d.id,d.vendor_name,d.iommugroup!=null&&d.iommugroup>=0?'IOMMU 组 '+d.iommugroup:''),
    disabled:d.iommugroup===-1,warning:d.iommugroup===-1?'未检测到 IOMMU 组':''
  }))
  const usable=rows.filter(d=>d.vendid&&d.prodid&&Number(d.class)!==9)
  return usable.filter(d=>!port||d.usbpath).map(d=>{
    const vendor=d.vendid+':'+d.prodid
    const addr=d.usbpath?d.busnum+'-'+d.usbpath:''
    const duplicate=!port&&usable.some(other=>other!==d&&other.vendid===d.vendid&&other.prodid===d.prodid)
    return {id:port?addr:vendor,title:d.product||vendor,sub:line(vendor,addr,d.manufacturer,d.serial),
      warning:duplicate?'存在相同设备 ID，请改用端口。':'',disabled:duplicate}
  })
}

export function Passthrough({node,config,close,save,slot}:Props&{node:string,slot?:string}) {
  const [kind,setKind]=useState(slot?.startsWith('hostpci')?'pci':'usb')
  const current=props(slot?config[slot]:'','host')
  const [source,setSource]=useState('host')
  const [picked,select]=useState('')
  const [search,find]=useState('')
  const pci=kind==='pci',mapped=source==='mapping',port=source==='port'
  const key=slot||freeSlot(config,pci?'hostpci':'usb')
  const list=useQuery<Device[]>(mapped?'/cluster/mapping/'+kind:nodePath(node)+'/hardware/'+kind,
    mapped?{'check-node':node}:undefined)
  const available=options(list.data||[],node,pci,mapped,port)
    .filter(d=>line(d.title,d.sub,d.id).toLowerCase().includes(search.trim().toLowerCase()))
  const selected=available.find(d=>d.id===picked&&!d.disabled)
  const mdev=useQuery<{type:string,name:string}[]>(pci&&selected?nodePath(node)+'/hardware/pci/'+enc(selected.id)+'/mdev':'')
  function changeSource(v:string) {setSource(v);select('');find('')}
  return <Sheet title={slot?'改绑 '+slot:'添加直通设备'} onClose={close}>
    <form className="stack" onSubmit={submit(v=>{
      if(!selected||!key)return
      const value=propString({...props(passthroughValue(selected.id,mapped,pci,v)),...subset(v,'pci.')})
      save('添加直通设备 '+key,{[key]:value},true,[node+' · '+selected.title,value,selected.warning,passthroughRisk].filter(Boolean).join('\n'))
    })}>
      {!slot&&<Tabs items={[{value:'usb',label:'USB'},{value:'pci',label:'PCI'}]} value={kind} onChange={v=>{setKind(v);changeSource('host')}}/>}
      {!pci&&key&&<Button onClick={()=>save('添加 SPICE USB 重定向端口',{[key]:'spice'})}>添加 SPICE 重定向端口</Button>}
      <Field label="来源"><select value={source} onChange={e=>changeSource(e.target.value)}>
        <option value="host">{pci?'PCI 地址':'USB 设备 ID'}</option>
        {!pci&&<option value="port">USB 端口</option>}
        <option value="mapping">集群映射</option>
      </select></Field>
      {pci&&String(config.machine).includes('q35')&&<Check name="pcie">以 PCI Express 接入</Check>}
      {pci&&!mapped&&<Check name="multi">直通该设备的全部功能</Check>}
      {!pci&&<Check name="usb3">启用 USB 3.0</Check>}
      <input type="search" placeholder="搜索名称或 ID" aria-label="筛选直通设备" value={search} onChange={e=>find(e.target.value)}/>
      <State {...list} retry={list.reload} empty={!available.length}/>
      <Group>{available.map((d,i)=><label key={d.id+'-'+i} className="row">
        <input type="radio" name="device" checked={selected===d} onChange={()=>select(d.id)} disabled={d.disabled}/>
        <span className="row-copy">{d.title}<small>{d.sub}</small>
          {d.warning&&<small className="danger-text">{d.warning}</small>}
        </span>
      </label>)}</Group>
      {pci&&selected&&<Fold title="GPU、ROM 与标识">
        <Choice name="pci.mdev" label="MDev 类型" choices={{'':'不使用',...Object.fromEntries((mdev.data||[]).map(t=>[t.type,t.name||t.type]))}}/>
        <Choice name="pci.x-vga" label="主 GPU" initial={current['x-vga']}/>
        <Choice name="pci.rombar" label="ROM BAR" initial={current.rombar}/>
        {['romfile','vendor-id','device-id','sub-vendor-id','sub-device-id'].map(k=><Field key={k} label={k}><input name={'pci.'+k} defaultValue={current[k]}/></Field>)}
      </Fold>}
      <Button type="submit" disabled={!key||!selected} variant="primary">{!key?'没有可用插槽':selected?'添加 '+key:'选择设备'}</Button>
    </form>
  </Sheet>
}
