import {usePageTab} from '../core'
import {useState} from 'react'
import {NodeSan} from './San'
import {Settings} from './NodeSettings'
import {NodeApt} from './NodeApt'
import {NodeAccessLog} from './NodeAccessLog'
import {Services} from './NodeServices'
import {Journal} from './NodeJournal'
import {PhysicalDisks} from './NodeDisks'
import {NetworkList} from './NodeNetwork'
import {Box, Clock3, Cpu, Globe, HardDrive, Layers, Monitor, Package, Play, PlugZap, Power, RotateCcw, Server, ShieldCheck, SquareTerminal, Usb} from 'lucide-react'
import {useCapabilities,bytes,duration,isGuest,label,percent,resourcePath,timestamp,useApp,useQuery,type Resource} from '../core'
import {Button,Facts,Group,Metrics,Row,Section,Sheet,State,Status} from '../ui'
import {Editor,flag,join,Records,Selector,text,type Input,type Item} from './shared'

export function NodeDetail({resource:r,initial}:{resource:Resource,initial?:string}){
  const [view,show]=usePageTab(r,initial||'overview')
  const [upgrade,runUpgrade]=useState(false)
  const {can}=useCapabilities()
  const base=resourcePath(r)
  const {run,open}=useApp()
  return <div className="stack">
    <Selector value={view} onChange={show} labels={{overview:'概况',resources:'资源',network:'网络',services:'服务',disks:'磁盘',hardware:'硬件',updates:'更新',log:'日志',access:'访问日志',settings:'系统'}}/>
    {view==='overview'&&<Summary r={r} show={show}/>}
    {view==='resources'&&<Clients r={r}/>}
    {view==='network'&&<NetworkList base={base} node={r.node}/>}
    {view==='services'&&<Services base={base}/>}
    {view==='disks'&&<><NodeSan node={r.node}/><PhysicalDisks base={base}/></>}
    {view==='hardware'&&<Hardware base={base}/>}
    {view==='updates'&&<>
      <div className="actions infra-actions">
        <Button icon={Package} onClick={()=>void run({path:base+'/apt/update',title:'更新软件包索引',detail:r.node})}>更新索引</Button>
        {can(base,'Sys.Console')&&can(base,'Sys.Modify')&&<Button icon={SquareTerminal} onClick={()=>runUpgrade(true)}>系统升级</Button>}
        <Button icon={SquareTerminal} disabled={!can(base,'Sys.Console')||r.status==='offline'} onClick={()=>open({kind:'console',resource:r})}>终端</Button>
      </div>
      <NodeApt base={base}/>
    </>}
    {upgrade&&<Sheet title="打开系统升级终端" onClose={()=>runUpgrade(false)} footer={<>
      <Button onClick={()=>runUpgrade(false)}>取消</Button>
      <Button variant="primary" onClick={()=>{runUpgrade(false);open({kind:'console',resource:r,cmd:'upgrade'})}}>打开终端</Button>
    </>}><p>{r.node} 将运行交互式升级。请先确认备份和管理连接可用，并在终端内核对软件包变更。</p></Sheet>}
    {view==='access'&&<NodeAccessLog base={base}/>}
    {view==='log'&&<Journal base={base}/>}
    {view==='settings'&&<Settings r={r}/>}
  </div>
}

function Summary({r,show}:{r:Resource,show:(s:string)=>void}){
  const {open,resources,run,permissions:{can}}=useApp()
  const base=resourcePath(r)
  const q=useQuery(base+'/status',undefined,15000)
  const s=q.data, cpu=s?.cpuinfo, kernel=s?.['current-kernel'],boot=s?.['boot-info']
  const enabled=can(base,'Sys.PowerMgmt')&&!!s?.uptime&&r.status!=='offline'
  const guests=resources.filter(x=>x.node===r.node&&isGuest(x)&&!x.template)
  const count=guests.filter(x=>x.status==='running').length
  const power=(command:'reboot'|'shutdown')=>void run({path:base+'/status',params:{command},danger:true,
    title:(command==='reboot'?'重启节点 ':'关闭节点 ')+r.node,detail:'节点上有 '+count+' 台正在运行的虚拟机或容器。操作会中断服务和管理连接。'})
  return <>
    <div className="actions infra-actions">
      <Button variant="primary" icon={SquareTerminal} disabled={!can(base,'Sys.Console')||r.status==='offline'} onClick={()=>open({kind:'console',resource:r})}>终端</Button>
      <Button disabled={!enabled} icon={RotateCcw} onClick={()=>power('reboot')}>重启</Button>
      <Button disabled={!enabled} icon={Power} onClick={()=>power('shutdown')}>关机</Button>
    </div>
    {r.status==='offline'&&can(base,'Sys.PowerMgmt')&&<Button onClick={()=>void run({title:'唤醒 '+r.node,path:base+'/wakeonlan'})}>网络唤醒</Button>}
    <Metrics resource={r}/>
    <Group>
      <Row icon={Layers} title="虚拟机与容器" end={count+' / '+guests.length+' 运行中'} onClick={()=>show('resources')}/>
      <Row icon={ShieldCheck} title="节点防火墙" onClick={()=>open({kind:'firewall',resource:r})}/>
      <Row icon={Server} title="系统设置" sub="DNS、时间、证书与维护" onClick={()=>show('settings')}/>
    </Group>
    <State loading={q.loading&&!s} error={q.error} retry={q.reload}/>
    {s&&<Section title="节点信息">
      <Facts data={{运行时间:duration(s.uptime),处理器:cpu?.model,逻辑核心:cpu?.cpus,插槽:cpu?.sockets,每插槽核心:cpu?.cores,
        CPU:percent(s.cpu),'I/O 等待':percent(s.wait),KSM:bytes(s.ksm?.shared),交换空间:bytes(s.swap?.used)+' / '+bytes(s.swap?.total),系统负载:s.loadavg?.join('  '),
        内存:bytes(s.memory?.used)+' / '+bytes(s.memory?.total),根分区:bytes(s.rootfs?.used)+' / '+bytes(s.rootfs?.total),
        内核:kernel?join(kernel.sysname,kernel.release,kernel.version):s.kversion,版本:s.pveversion,引导模式:join(boot?.mode,flag(boot?.secureboot)?'Secure Boot':'')}}/>
    </Section>}
  </>
}

function Clients({r}:{r:Resource}){
  const {resources,run,open}=useApp()
  const rows=resources.filter(x=>x.node===r.node)
  const guests=rows.filter(isGuest).sort((a,b)=>a.vmid!-b.vmid!)
  const storage=rows.filter(x=>x.type==='storage')
  return <>
    <div className="actions infra-actions">
      <Button icon={Monitor} onClick={()=>open({kind:'create',type:'qemu',node:r.node})}>创建虚拟机</Button>
      <Button icon={Box} onClick={()=>open({kind:'create',type:'lxc',node:r.node})}>创建容器</Button>
    </div>
    <Section title={'虚拟机与容器 · '+guests.length}><Group>
      {guests.map(g=><Row key={g.id} icon={g.type==='qemu'?Monitor:Box} title={label(g)} sub={join(g.vmid,g.template?'模板':'')} end={<Status value={g.status}/>} onClick={()=>open({kind:'guest',resource:g})}/>)}
      <State empty={!guests.length}/>
    </Group></Section>
    {!!storage.length&&<Section title="存储"><Group>{storage.map(s=><Row key={s.id} title={s.storage} icon={HardDrive} end={bytes(s.disk)+' / '+bytes(s.maxdisk)} onClick={()=>open({kind:'storage',resource:s})}/>)}</Group></Section>}
    {!!guests.length&&<Section title="批量操作"><Group>
      <Row icon={Play} title="全部启动" onClick={()=>void run({path:resourcePath(r)+'/startall',params:{force:1},title:'全部启动',detail:r.node+' 上的虚拟机与容器，包括未设开机启动的实例。'})}/>
      <Row danger icon={Power} title="全部关机" onClick={()=>void run({path:resourcePath(r)+'/stopall',params:{'force-stop':0},danger:true,title:'全部关机',detail:r.node+' 上的虚拟机与容器将停止服务。超时后不强制停止。'})}/>
    </Group></Section>}
  </>
}

function Hardware({base}:{base:string}){
  const [type,set]=useState('pci')
  const pci=type==='pci'
  return <>
    <Selector labels={{pci:'PCI',usb:'USB'}} value={type} onChange={set}/>
    <Records key={type} title={pci?'PCI 设备':'USB 设备'} path={base+'/hardware/'+type} params={pci?{'pci-class-blacklist':''}:undefined}
      search="查找设备、厂商或编号"
      row={(d,select)=>pci?
        <Row icon={Cpu} title={d.device_name||d.device} sub={join(d.id,d.vendor_name)} end={d.iommugroup!=null?'IOMMU '+d.iommugroup:null} onClick={select}/>:
        <Row icon={Usb} title={d.product||d.prodid} sub={join(d.vendid+':'+d.prodid,d.manufacturer)} end={d.usbpath} onClick={select}/>}
      details={(d,close)=><Sheet title={pci?d.id:d.product||d.prodid} onClose={close}>
        <Facts data={pci?{设备:d.device_name,厂商:d.vendor_name,标识:join(d.vendor,d.device),类:d.class,IOMMU组:d.iommugroup,
          子系统:d.subsystem_device_name,子系统厂商:d.subsystem_vendor_name,支持介导设备:flag(d.mdev)}:
          {设备:d.product,厂商:d.manufacturer,标识:d.vendid+':'+d.prodid,序列号:d.serial,总线:d.busnum,设备号:d.devnum,端口:d.port,速率:d.speed&&d.speed+' Mbps'}}/>
      </Sheet>}/>
  </>
}
