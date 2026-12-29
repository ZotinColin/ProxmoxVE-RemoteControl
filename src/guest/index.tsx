import {usePreference,usePageTab} from '../core'
import {Editor} from '../infra/shared'
import {useState,type ReactNode} from 'react'
import {
  ArrowRightLeft, Box, ChevronDown, Copy, Cpu, HardDrive, LayoutTemplate, MemoryStick, Monitor, Moon,
  Network, Pause, Play, Power, RotateCcw, RotateCw, Shield, Square, Terminal, Trash2, type LucideIcon
} from 'lucide-react'
import {bytes, duration, percent, resourcePath, timestamp, useCapabilities, useApp, useQuery, type Resource} from '../core'
import {Button, Capacity, Facts, Group, Metrics, Row, Section, Sheet, State, Status, Tabs} from '../ui'
import {guestId, submit, type Config} from './fields'
import {Backup, Snapshots} from './protection'
import {Clone, Migrate} from './transfer'
import {DeleteGuest, StopGuest} from './Destructive'
import {Hardware} from './hardware'
import {props} from './editorParams'
import {Tags} from './FormParts'
import {PathACL} from '../infra/Access'
import {Replication,HighAvailability} from '../infra/Jobs'


const tabs=[
  {value:'overview',label:'概览'}, {value:'hardware',label:'配置'}, {value:'snapshot',label:'快照'}, {value:'backup',label:'备份'}
]
const powerLabels:Record<string,[string,LucideIcon,string?]>={
  start:['启动',Play],shutdown:['关机',Power],reboot:['重启',RotateCw],resume:['恢复运行',Play],
  suspend:['暂停',Pause],hibernate:['休眠到磁盘',Moon],reset:['强制重置',RotateCcw,'强制重启，未保存的数据将丢失。'],
  stop:['强制停止',Square,'立即断电，未保存的数据将丢失。']
}

export function Guest({resource,initial}: {resource:Resource,initial?:string}) {
  const {open,run,resources}=useApp()
  const [requested,select]=usePageTab(resource,initial||'overview')
  const {can}=useCapabilities()
  const allowed=(priv:string)=>can('/vms/'+resource.vmid,'VM.'+priv)
  const [sheet,show]=useState('')
  const close=()=>show('')
  const [noteMode]=usePreference('note.mode','auto')
  const [doubleClick]=usePreference('note.dbl',true)
  const base=resourcePath(resource)
  const current=useQuery(base+'/status/current',undefined,10000)
  const config=useQuery<Config>(base+'/config')
  const live=resources.find(r=>r.id===resource.id) ?? resource
  const data=current.data
  const r={...live,...data,vmid:resource.vmid,node:resource.node,type:resource.type} as Resource
  const vm=r.type==='qemu'
  const meta=props(config.data?.meta)
  const host=resources.find(n=>n.type==='node'&&n.node===r.node)
  const template=!!+(r.template??config.data?.template??0)
  const pages=tabs.filter(t=>t.value==='snapshot'?!template&&['Snapshot','Snapshot.Rollback','Audit'].some(allowed):
    t.value==='backup'?allowed('Backup'):true)
  const tab=pages.some(t=>t.value===requested)?requested:'overview'
  const paused=['prelaunch','paused','suspended'].includes(r.qmpstatus) || ['paused','suspended'].includes(r.status??'') || r.lock==='suspended'
  const running=r.status==='running'
  const stopped=r.status==='stopped' && !paused
  const active=running||paused
  const id=guestId(r)
  const reload=()=>{config.reload();current.reload()}
  const act=(action:string)=>{
    if(action==='stop'){show('stop');return}
    if(action==='hibernate'){
      void run({title:'休眠 '+id,detail:'将内存状态写入磁盘，服务暂停至下次启动。',path:base+'/status/suspend',params:{todisk:true},after:()=>{reload();close()}})
      return
    }
    const [label,,warning]=powerLabels[action]
    void run({title:label+' '+id,detail:warning||r.node,danger:!!warning,path:base+'/status/'+action,after:()=>{reload();close()}})
  }
  const primary=paused?'resume':running?'shutdown':'start'
  const powerMenu=paused?(running?['resume','stop']:['resume']):running?['shutdown','reboot','suspend',...(vm?['hibernate','reset']:[]),'stop']:['start']
  const migrated=live.node!==resource.node
  if(migrated) return <Group><Row title={'已迁移到 '+live.node} sub="打开当前位置" onClick={()=>open({kind:'guest',resource:live})}/></Group>
  return <div className="stack">
    <div className="panel pad stack">
      <div className="between">
        <div className="actions">{vm?<Monitor size={20}/>:<Box size={20}/>}<strong>{vm?'QEMU':'LXC'} {r.vmid}</strong><span className="muted">{r.node}</span></div>
        {template?<small>模板</small>:<Status value={paused?'paused':r.status}/>}
      </div>
      {r.lock && <small>锁定 · {r.lock}</small>}
      {template?<Button disabled={!allowed('Clone')} icon={Copy} variant="primary" onClick={()=>show('clone')}>克隆</Button>:
      <div className="guest-quick">
        <Button icon={Terminal} onClick={()=>open({kind:'console',resource:r})} variant="primary" disabled={!allowed('Console')}>控制台</Button>
        <div className="guest-power">
          <Button icon={powerLabels[primary][1]} disabled={!active&&!stopped||!allowed('PowerMgmt')} onClick={()=>act(primary)}>{powerLabels[primary][0]}</Button>
          <Button icon={ChevronDown} aria-label="更多电源选项" onClick={()=>show('power')} disabled={!active&&!stopped||!allowed('PowerMgmt')}/>
        </div>
      </div>}
    </div>
    <State error={current.error} retry={current.reload}/>
    <Tabs items={pages} value={tab} onChange={select}/>
    {tab==='overview' && <>
      {!template && <>
        <div className="guest-usage panel pad">
          <Usage icon={Cpu} label="CPU" ratio={r.cpu} sub={(r.cpus??r.maxcpu??'—')+' 核'}/>
          <Usage icon={MemoryStick} label="内存" ratio={r.maxmem? r.mem/r.maxmem:undefined} sub={<Capacity current={r.mem} max={r.maxmem}/>}/>
        </div>
        <Metrics resource={r}/>
      </>}
      {config.data&&<details className="panel pad guest-note" open={noteMode==='open'||noteMode==='auto'&&!!config.data.description}>
        <summary>备注</summary>
        <p onDoubleClick={()=>{if(doubleClick&&allowed('Config.Options'))show('note')}}>{config.data.description||'暂无备注'}</p>
        {allowed('Config.Options')&&<Button onClick={()=>show('note')}>编辑备注</Button>}
      </details>}
      {sheet==='note'&&<Editor title="编辑备注" fields={[{key:'description',label:'备注',kind:'textarea',clear:'empty'}]}
        source={config.data} onClose={close} after={reload} request={{title:'更新备注',path:base+'/config',method:'PUT',params:{digest:config.data?.digest}}}/>}
      <Facts data={{
        ...(vm?{'宿主内存':bytes(r.memhost)}:{'交换空间':bytes(r.swap)+' / '+bytes(r.maxswap),'无特权':!!Number(config.data?.unprivileged),'系统':config.data?.ostype}),
        '架构':config.data?.arch||(vm?host?.['host-arch']||'x86_64':'amd64'),
        'HA':r.hastate||r.ha?.state||(r.ha?.managed?'已管理':'未管理'),
        ...(template?{'核心':config.data?.cores,'内存':config.data?.memory+' MiB'}:{}),
        '运行时长':duration(r.uptime),'磁盘容量':bytes(r.maxdisk),'磁盘读 / 写':bytes(r.diskread)+' / '+bytes(r.diskwrite),
        '网络收 / 发':bytes(r.netin)+' / '+bytes(r.netout),
        '随节点启动':config.data ? !!+config.data.onboot : undefined,
        ...(r.pool?{'资源池':r.pool}:{}),...(r.tags?{'标签':r.tags.split(';').join(' · ')}:{}),

      }}/>
      <Group>
        <Row title="实例身份" icon={Copy} sub={r.uid||meta.uid||'尚未注册'} onClick={()=>show('identity')}/>
        {allowed('Config.Options')&&<Row title="标签" icon={Box} sub={config.data?.tags||'添加标签'} onClick={()=>show('tags')}/>}
        <Row title="任务历史" icon={RotateCcw} onClick={()=>open({kind:'tasks',node:r.node,vmid:r.vmid!})}/>
        {running && <Row icon={Network} title="网络地址" sub={vm?'QEMU Guest Agent':undefined} onClick={()=>show('ip')}/>}
        {allowed('Audit')&&<Row icon={Shield} title="防火墙" onClick={()=>open({kind:'firewall',resource:r})}/>}
        {allowed('Backup')&&<Row icon={HardDrive} title="备份与恢复" onClick={()=>select('backup')}/>}
      </Group>
      <Section title="管理">
        <Group>
          {can('/nodes/'+r.node,'Sys.Console')&&<Row icon={Shield} title="高可用" sub={r.hastate||r.ha?.state} onClick={()=>show('ha')}/>}
          {allowed('Backup')&&<Row icon={Copy} title="复制计划" onClick={()=>show('replication')}/>}
          {can('/vms/'+r.vmid,'Permissions.Modify')&&<Row icon={Shield} title="实例权限" onClick={()=>show('acl')}/>}
          {!template && allowed('Clone') && <Row icon={Copy} title="克隆" onClick={()=>show('clone')}/>}
          {allowed('Migrate')&&<Row icon={ArrowRightLeft} title="迁移" onClick={()=>show('migrate')}/>}
          {stopped && allowed('Allocate')&&!template && <Row icon={LayoutTemplate} title="转换为模板" onClick={()=>{
            void run({title:'转换为模板',detail:id+' 转换后不能直接启动，此操作不可撤销。',path:base+'/template',danger:true,after:reload})
          }}/>}
          {stopped && allowed('Allocate')&& <Row icon={Trash2} title="删除" danger onClick={()=>show('delete')}/>}
        </Group>
      </Section>
    </>}
    {tab==='hardware' && (config.data?<Hardware resource={r} config={config.data} reload={reload}/>:<State {...config} retry={config.reload}/>)}
    {!template && tab==='snapshot' && <Snapshots resource={r}/>}
    {tab==='backup' && <Backup resource={r}/>}
    {sheet==='power' && <Sheet title="电源" onClose={close}>
      <Group>{powerMenu.map(key=><Row key={key} title={powerLabels[key][0]} icon={powerLabels[key][1]} danger={!!powerLabels[key][2]} onClick={()=>act(key)}/>)}</Group>
    </Sheet>}
    {sheet==='acl'&&<Sheet title={'实例权限 · '+id} onClose={close}><PathACL path={'/vms/'+r.vmid}/></Sheet>}
    {sheet==='ha'&&<Sheet title={'高可用 · '+id} onClose={close}><HighAvailability guest={r}/></Sheet>}
    {sheet==='replication'&&<Sheet title={'复制计划 · '+id} onClose={close}><Replication vmid={r.vmid}/></Sheet>}
    {sheet==='identity'&&<Sheet title="实例身份" onClose={close}><div className="stack">
      <Facts data={{'唯一 ID':r.uid||meta.uid,'注册时间':meta.rtime?timestamp(+meta.rtime/1000):undefined,'创建时间':meta.ctime?timestamp(+meta.ctime):undefined}}/>
      {(r.uid||meta.uid)&&<Button onClick={()=>void navigator.clipboard.writeText(r.uid||meta.uid)}>复制唯一 ID</Button>}
    </div></Sheet>}
    {sheet==='tags'&&<Sheet title="标签" onClose={close}><form className="stack" onSubmit={submit(v=>void run({title:'修改标签',path:base+'/config',method:vm?'POST':'PUT',params:v.tags?{tags:v.tags}:{delete:'tags'},after:()=>{reload();close()}}))}>
      <Tags value={config.data?.tags}/><Button type="submit" variant="primary">保存</Button></form></Sheet>}
    {sheet==='ip' && <Addresses base={base} vm={vm} onClose={close}/>}
    {sheet==='clone' && <Clone resource={r} template={template} onClose={close}/>}
    {sheet==='migrate' && <Migrate resource={r} onClose={close}/>}
    {sheet==='delete' && <DeleteGuest resource={r} onClose={close}/>}
    {sheet==='stop' && <StopGuest resource={r} onClose={close} done={()=>{reload();close()}}/>}
  </div>
}

function Usage({icon:Icon,label,ratio,sub}:{icon:LucideIcon,label:string,ratio?:number,sub:ReactNode}) {
  return <div>
    <small><Icon size={16}/> {label}</small>
    <strong>{percent(ratio)}</strong>
    <div><span style={{width:Math.min(100,Math.max(0,(ratio||0)*100))+'%'}}/></div>
    <small>{sub}</small>
  </div>
}

type Address={name:string,hwaddr?:string,'hardware-address'?:string,'ip-addresses'?:{'ip-address':string,prefix?:number}[],inet?:string,inet6?:string}
function Addresses({base,vm,onClose}:{base:string,vm:boolean,onClose:()=>void}) {
  const query=useQuery(base+(vm?'/agent/network-get-interfaces':'/interfaces'))
  const interfaces:Address[]=(vm?query.data?.result:query.data) || []
  return <Sheet title="网络地址" onClose={onClose}>
    <State {...query} retry={query.reload} empty={!interfaces.length}/>
    <Group>{interfaces.map(i=>{
      const ips=i['ip-addresses']?.map(a=>a['ip-address']+(a.prefix!=null?'/'+a.prefix:''))
      return <Row key={i.name} title={i.name} sub={[i.hwaddr||i['hardware-address'],...(ips?.length?ips:[i.inet,i.inet6])].filter(Boolean).join(' · ')||'—'}/>
    })}</Group>
  </Sheet>
}
