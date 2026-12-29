import {useState} from 'react'
import {Services} from './NodeServices'
import {Journal} from './NodeJournal'
import {PhysicalDisks} from './NodeDisks'
import {NetworkList} from './NodeNetwork'
import {Box, Clock3, Cpu, Globe, HardDrive, Layers, Monitor, Package, Play, PlugZap, Power, RotateCcw, Server, ShieldCheck, SquareTerminal, Usb} from 'lucide-react'
import {useCapabilities,bytes,duration,isGuest,label,percent,resourcePath,timestamp,useApp,useQuery,type Resource} from '../core'
import {Button,Facts,Group,Metrics,Row,Section,Sheet,State,Status} from '../ui'
import {Editor,flag,join,Records,Selector,text,type Input,type Item} from './shared'

export function NodeDetail({resource:r}:{resource:Resource}){
  const [view,show]=useState('overview')
  const [repositories,setRepositories]=useState(false)
  const [upgrade,runUpgrade]=useState(false)
  const {can}=useCapabilities()
  const base=resourcePath(r)
  const {run,open}=useApp()
  return <div className="stack">
    <Selector value={view} onChange={show} labels={{overview:'概况',resources:'资源',network:'网络',services:'服务',disks:'磁盘',hardware:'硬件',updates:'更新',log:'日志',settings:'系统'}}/>
    {view==='overview'&&<Summary r={r} show={show}/>}
    {view==='resources'&&<Clients r={r}/>}
    {view==='network'&&<NetworkList base={base} node={r.node}/>}
    {view==='services'&&<Services base={base}/>}
    {view==='disks'&&<PhysicalDisks base={base}/>}
    {view==='hardware'&&<Hardware base={base}/>}
    {view==='updates'&&<>
      <div className="actions infra-actions">
        <Button icon={Package} onClick={()=>void run({path:base+'/apt/update',title:'更新软件包索引',detail:r.node})}>更新索引</Button>
        <Button onClick={()=>setRepositories(true)}>软件源</Button>
        {can(base,'Sys.Console')&&can(base,'Sys.Modify')&&<Button icon={SquareTerminal} onClick={()=>runUpgrade(true)}>系统升级</Button>}
        <Button icon={SquareTerminal} disabled={!can(base,'Sys.Console')||r.status==='offline'} onClick={()=>open({kind:'console',resource:r})}>终端</Button>
      </div>
      <Records title="可更新的软件包" path={base+'/apt/update'} search="搜索软件包"
        row={(pkg,select)=><Row title={pkg.Package} sub={join(pkg.Title,pkg.OldVersion+' → '+pkg.Version)} onClick={select}/>}
        details={(p,close)=><Sheet title={p.Package} onClose={close}><Facts data={{当前版本:p.OldVersion,可用版本:p.Version,架构:p.Arch,来源:p.Origin,优先级:p.Priority,描述:p.Description}}/></Sheet>}/>
    </>}
    {upgrade&&<Sheet title="打开系统升级终端" onClose={()=>runUpgrade(false)} footer={<>
      <Button onClick={()=>runUpgrade(false)}>取消</Button>
      <Button variant="primary" onClick={()=>{runUpgrade(false);open({kind:'console',resource:r,cmd:'upgrade'})}}>打开终端</Button>
    </>}><p>{r.node} 将运行交互式升级。请先确认备份和管理连接可用，并在终端内核对软件包变更。</p></Sheet>}
    {repositories&&<Repositories path={base+'/apt/repositories'} close={()=>setRepositories(false)}/>}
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

function Settings({r}:{r:Resource}){
  const base=resourcePath(r)
  const {run}=useApp()
  const [page,select]=useState('')
  const close=()=>select('')
  const dns=useQuery(base+'/dns')
  const time=useQuery(base+'/time')
  const config=useQuery(base+'/config')
  const q=useQuery<Item[]>(page==='cert'?base+'/certificates/info':'')
  const edit=page==='dns'?dns:page==='time'?time:config
  const options:Record<string,{title:string,fields:Input[]}>={
    dns:{title:'DNS 服务器',fields:[text('search','搜索域','home.arpa',true),text('dns1','首选 DNS'),text('dns2','备用 DNS'),text('dns3','其他 DNS')].map(f=>({...f,fixed:true}))},
    time:{title:'时区',fields:[text('timezone','时区','Asia/Shanghai',true)]},
    config:{title:'节点选项',fields:[{key:'description',label:'备注',kind:'textarea',clear:'delete'},{...text('startall-onboot-delay','开机启动延迟（秒）'),min:0,kind:'number',clear:'delete'},{...text('wakeonlan','网络唤醒 MAC 地址'),clear:'delete'}]}
  }
  return <>
    <Group>
      <Row icon={Globe} title="DNS 服务器" sub={dns.error||join(dns.data?.search,dns.data?.dns1,dns.data?.dns2)} onClick={()=>select('dns')}/>
      <Row icon={Clock3} title="时间与时区" sub={time.error||join(time.data?.timezone,timestamp(time.data?.time))} onClick={()=>select('time')}/>
      <Row icon={PlugZap} title="节点选项" sub={config.error||config.data?.description||'启动延迟、网络唤醒与备注'} onClick={()=>select('config')}/>
      <Row icon={ShieldCheck} title="证书信息" onClick={()=>select('cert')}/>
    </Group>
    <Section title="HA 节点维护"><Group>
      {['enable','disable'].map(v=>{
        const title=(v==='enable'?'进入':'退出')+'维护模式'
        return <Row key={v} title={title} onClick={()=>void run({path:base+'/maintenance',method:'PUT',params:{'maintenance-mode':v},danger:true,title,detail:r.node+' · 可能触发高可用资源迁移。'})}/>
      })}
    </Group></Section>
    {page==='cert'&&<Sheet title="证书信息" onClose={close}><div className="stack">
      <State {...q} empty={!q.data?.length} retry={q.reload}/>
      {q.data?.map(c=><Facts key={c.filename} data={{文件:c.filename,主题:c.subject,颁发者:c.issuer,到期时间:timestamp(c.notafter),指纹:c.fingerprint}}/>)}
    </div></Sheet>}
    {page&&page!=='cert'&&(edit.data?<Editor title={options[page].title} source={edit.data} onClose={close} after={edit.reload}
      fields={options[page].fields} request={{path:base+'/'+page,method:'PUT',title:'修改'+options[page].title,detail:r.node,params:{digest:edit.data.digest}}}/>:
      <Sheet title={options[page].title} onClose={close}><State {...edit} retry={edit.reload}/></Sheet>)}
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

function Repositories({path,close}:{path:string,close:()=>void}){
  const {run}=useApp()
  const q=useQuery(path)
  const digest=q.data?.digest
  const files:Item[]=q.data?.files??[]
  const additional:Item[]=q.data?.['standard-repos']?.filter((s:Item)=>s.status==null)??[]
  return <Sheet title="APT 软件源" onClose={close}>
    <div className="stack">
      <State {...q} empty={!files.length&&!additional.length} retry={q.reload}/>
      {q.data?.errors?.map((e:Item)=><p key={e.path} className="danger-text">{e.path} · {e.error}</p>)}
      {files.map(f=><Section key={f.path} title={f.path}><Group>
        {f.repositories.map((r:Item,index:number)=>{
          const active=flag(r.Enabled)
          const name=r.URIs.join(', ')
          return <Row key={index} title={name} sub={join(r.Suites.join(', '),r.Components?.join(', '))}
            end={<Status value={active?'enabled':'disabled'}/>}
            onClick={()=>void run({title:(active?'禁用':'启用')+'软件源',detail:join(name,r.Components?.join(', ')),path,
              params:{digest,path:f.path,index,enabled:!active},danger:true,after:q.reload})}/>
        })}
      </Group></Section>)}
      {q.data?.infos?.map((info:Item,i:number)=><small key={i}>{info.message}</small>)}
      {!!additional.length&&<Section title="添加标准软件源"><Group>
        {additional.map(s=><Row key={s.handle} title={s.name} sub={s.handle}
          onClick={()=>void run({title:'添加软件源',detail:s.name,path,method:'PUT',params:{handle:s.handle,digest},danger:true,after:q.reload})}/>)}
      </Group></Section>}
    </div>
  </Sheet>
}
