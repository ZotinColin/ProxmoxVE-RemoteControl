import {useState} from 'react'
import {Box, Clock3, Cpu, FileText, Globe, HardDrive, Layers, Monitor, Network, Package, Play, PlugZap, Power, RotateCcw, Server, ShieldCheck, SquareTerminal, Usb} from 'lucide-react'
import {bytes,duration,enc,isGuest,label,percent,resourcePath,timestamp,useApp,useQuery,type Resource} from '../core'
import {Button,Facts,Group,Metrics,Row,Section,Sheet,State,Status} from '../ui'
import {choice,Editor,flag,join,Log,names,Records,Selector,text,yesNo,type Input,type Item} from './shared'

export function NodeDetail({resource:r}:{resource:Resource}){
  const [view,show]=useState('overview')
  const [repositories,setRepositories]=useState(false)
  const base=resourcePath(r)
  const {run,open}=useApp()
  return <div className="stack">
    <Selector value={view} onChange={show} labels={{overview:'概况',resources:'资源',network:'网络',services:'服务',disks:'磁盘',hardware:'硬件',updates:'更新',log:'日志',settings:'系统'}}/>
    {view==='overview'&&<Summary r={r} show={show}/>}
    {view==='resources'&&<Clients r={r}/>}
    {view==='network'&&<NetworkList base={base} node={r.node}/>}
    {view==='services'&&<Records path={base+'/services'} title="系统服务" search="搜索服务"
      row={(s,select)=><Row title={s.service} sub={s.desc} end={<Status value={s.state}/>} onClick={select}/>}
      details={(s,close,reload)=><Service base={base} service={s} close={close} reload={reload}/>}/>}
    {view==='disks'&&<Records path={base+'/disks/list'} title="物理磁盘"
      row={(d,select)=><Row icon={HardDrive} title={d.model||d.devpath} sub={join(d.devpath,bytes(d.size),d.used)} end={<Status value={d.health}/>} onClick={select}/>}
      details={(d,close)=><DiskInfo base={base} disk={d} close={close}/>}/>}
    {view==='hardware'&&<Hardware base={base}/>}
    {view==='updates'&&<>
      <div className="actions infra-actions">
        <Button icon={Package} onClick={()=>void run({path:base+'/apt/update',title:'更新软件包索引',detail:r.node})}>更新索引</Button>
        <Button onClick={()=>setRepositories(true)}>软件源</Button>
        <Button icon={SquareTerminal} onClick={()=>open({kind:'console',resource:r})}>终端</Button>
      </div>
      <Records title="可更新的软件包" path={base+'/apt/update'} search="搜索软件包"
        row={(pkg,select)=><Row title={pkg.Package} sub={join(pkg.Title,pkg.OldVersion+' → '+pkg.Version)} onClick={select}/>}
        details={(p,close)=><Sheet title={p.Package} onClose={close}><Facts data={{当前版本:p.OldVersion,可用版本:p.Version,架构:p.Arch,来源:p.Origin,优先级:p.Priority,描述:p.Description}}/></Sheet>}/>
    </>}
    {repositories&&<Repositories path={base+'/apt/repositories'} close={()=>setRepositories(false)}/>}
    {view==='log'&&<Log path={base+'/syslog'}/>}
    {view==='settings'&&<Settings r={r}/>}
  </div>
}

function Summary({r,show}:{r:Resource,show:(s:string)=>void}){
  const {open,resources,run}=useApp()
  const base=resourcePath(r)
  const q=useQuery(base+'/status',undefined,15000)
  const s=q.data, cpu=s?.cpuinfo
  const guests=resources.filter(x=>x.node===r.node&&isGuest(x)&&!x.template)
  const count=guests.filter(x=>x.status==='running').length
  const power=(command:'reboot'|'shutdown')=>void run({path:base+'/status',params:{command},danger:true,
    title:(command==='reboot'?'重启节点 ':'关闭节点 ')+r.node,detail:'节点上有 '+count+' 台正在运行的虚拟机或容器。操作会中断服务和管理连接。'})
  return <>
    <div className="actions infra-actions">
      <Button variant="primary" icon={SquareTerminal} onClick={()=>open({kind:'console',resource:r})}>终端</Button>
      <Button icon={RotateCcw} onClick={()=>power('reboot')}>重启</Button>
      <Button icon={Power} onClick={()=>power('shutdown')}>关机</Button>
    </div>
    <Metrics resource={r}/>
    <Group>
      <Row icon={Layers} title="虚拟机与容器" end={count+' / '+guests.length+' 运行中'} onClick={()=>show('resources')}/>
      <Row icon={ShieldCheck} title="节点防火墙" onClick={()=>open({kind:'firewall',resource:r})}/>
      <Row icon={Server} title="系统设置" sub="DNS、时间、证书与维护" onClick={()=>show('settings')}/>
    </Group>
    <State loading={q.loading&&!s} error={q.error} retry={q.reload}/>
    {s&&<Section title="节点信息">
      <Facts data={{运行时间:duration(s.uptime),处理器:cpu?.model,逻辑核心:cpu?.cpus,
        CPU:percent(s.cpu),系统负载:s.loadavg?.join('  '),
        内存:bytes(s.memory?.used)+' / '+bytes(s.memory?.total),根分区:bytes(s.rootfs?.used)+' / '+bytes(s.rootfs?.total),
        内核:s['current-kernel']?.release??s.kversion,版本:s.pveversion,引导模式:s['boot-info']?.mode}}/>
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

function Service({base,service:s,close,reload}:{base:string,service:Item,close:()=>void,reload:()=>void}){
  const {run}=useApp()
  const [log,toggle]=useState(false)
  function act(cmd:string,title:string){
    void run({title:title+' '+s.service,path:base+'/services/'+enc(s.service)+'/'+cmd,
      danger:cmd!=='start',detail:cmd!=='start'?'管理连接和依赖此服务的任务可能中断。':s.desc,after:()=>{close();reload()}})
  }
  return <Sheet title={s.service} onClose={close}>
    <div className="stack">
      <Facts data={{服务:s.desc,状态:<Status value={s.state}/>,启动策略:s['unit-state']}}/>
      <div className="actions">
        {s.state==='running'?<>
          <Button onClick={()=>act('reload','重新加载')}>重载</Button>
          <Button onClick={()=>act('restart','重启')}>重启</Button>
          <Button variant="danger" onClick={()=>act('stop','停止')}>停止</Button>
        </>:<Button variant="primary" onClick={()=>act('start','启动')}>启动</Button>}
      </div>
      <Button icon={FileText} onClick={()=>toggle(!log)}>{log?'收起':'查看'}日志</Button>
      {log&&<Log path={base+'/syslog'} service={s.service}/>}
    </div>
  </Sheet>
}
function DiskInfo({base,disk:d,close}:{base:string,disk:Item,close:()=>void}){
  const q=useQuery(base+'/disks/smart',{disk:d.devpath})
  return <Sheet title={d.devpath} onClose={close}>
    <div className="stack">
      <Facts data={{型号:d.model,容量:bytes(d.size),接口:d.transport,序列号:d.serial,用途:d.used,健康:q.data?.health??d.health,磨损:d.wearout}}/>
      <Section title="S.M.A.R.T.">
        <State {...q} retry={q.reload} empty={!q.data?.text&&!q.data?.attributes?.length}/>
        {q.data?.text&&<pre className="infra-log">{q.data.text}</pre>}
        {q.data?.attributes?.map((a:Item,i:number)=><Row key={i} title={a.name} sub={join(a.id,a.flags)} end={a.raw??a.value}/>)}
      </Section>
    </div>
  </Sheet>
}

const netTypes={bridge:'Linux Bridge',bond:'Linux Bond',vlan:'Linux VLAN'}
function NetworkList({base,node}:{base:string,node:string}){
  const path=base+'/network'
  const {run}=useApp()
  return <>
    <Records title="网络接口" path={path} create="创建"
      row={(n,select)=><Row icon={Network} title={n.iface} sub={join(n.type,n.cidr??n.address,n.cidr6??n.address6,n.bridge_ports,n.slaves)} end={<Status value={flag(n.active)?'active':'inactive'}/>} onClick={select}/>}
      details={(n,close,reload)=>{
        const edit=!!n.iface
        const target=edit?path+'/'+enc(n.iface):path
        const fields:Input[]=[
          ...edit?[]:[text('iface','接口名','vmbr1',true),{...choice('type','类型',netTypes,'bridge'),required:true}],
          choice('autostart','开机启动',yesNo,'1'),
          {...text('bridge_ports','桥接端口','enp1s0 enp2s0'),when:v=>v.type==='bridge',clear:'delete'},
          {...choice('bridge_vlan_aware','VLAN 感知',yesNo),when:v=>v.type==='bridge'},
          {...text('slaves','成员端口','enp1s0 enp2s0',true),when:v=>v.type==='bond'},
          {...choice('bond_mode','绑定模式',names(['balance-rr','active-backup','balance-xor','broadcast','802.3ad','balance-tlb','balance-alb']),'active-backup'),when:v=>v.type==='bond'},
          {...text('vlan-raw-device','父接口','enp1s0',true),when:v=>v.type==='vlan'},
          {...text('vlan-id','VLAN ID','10',true),when:v=>v.type==='vlan',kind:'number',min:1},
          {...text('cidr','IPv4 / CIDR','192.168.1.2/24'),clear:'delete'},
          {...text('gateway','IPv4 网关'),clear:'delete'},
          {...text('cidr6','IPv6 / CIDR','2001:db8::2/64'),clear:'delete'},
          {...text('gateway6','IPv6 网关'),clear:'delete'},
          {...text('mtu','MTU','1500'),kind:'number',clear:'delete'},
          {...text('comments','备注'),clear:'delete'}]
        // The device type is immutable, but the API requires it even for updates.
        if(edit) fields.unshift({...text('type','类型'),when:()=>false})
        return <Editor title={n.iface||'创建网络接口'} onClose={close} after={reload} source={n} fields={fields}
          request={{title:'保存网络配置',path:target,method:edit?'PUT':'POST',params:edit?{type:n.type}:undefined,detail:node+' · 应用配置后生效'}}
          remove={edit&&['bridge','bond','vlan'].includes(n.type)?{title:'移除接口 '+n.iface,path:target,method:'DELETE',detail:'应用配置后，依赖此接口的设备可能断网。'}:undefined}>
          {edit&&<Facts data={{类型:n.type,当前地址:n.cidr??n.address,IPv6:n.cidr6??n.address6,状态:flag(n.active)?'已激活':'未激活'}}/>}
        </Editor>
      }}/>
    <div className="actions infra-actions">
      <Button onClick={()=>void run({path,method:'DELETE',danger:true,title:'撤销所有待应用的网络更改',detail:node})}>撤销更改</Button>
      <Button variant="primary" onClick={()=>void run({path,method:'PUT',danger:true,title:'应用全部网络配置',detail:node+' · 管理连接和虚拟机网络可能中断，请确保可从其他方式访问节点。'})}>应用配置</Button>
    </div>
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
