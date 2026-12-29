import {useState} from 'react'
import {
  ArrowRightLeft, Box, ChevronDown, Copy, Cpu, HardDrive, LayoutTemplate, MemoryStick, Monitor,
  Network, Pause, Play, Power, RotateCcw, RotateCw, Shield, Square, Terminal, Trash2, type LucideIcon
} from 'lucide-react'
import {bytes, duration, percent, resourcePath, useApp, useQuery, type Resource} from '../core'
import {Button, Facts, Field, Group, Metrics, Row, Section, Sheet, State, Status, Tabs} from '../ui'
import {Check, guestId, submit, type Config} from './fields'
import {Backup, Snapshots} from './protection'
import {Clone, Migrate} from './transfer'
import {Hardware} from './hardware'
import './guest.css'

export {CreateGuest, Restore} from './create'

const tabs=[
  {value:'overview',label:'概览'}, {value:'hardware',label:'配置'}, {value:'snapshot',label:'快照'}, {value:'backup',label:'备份'}
]
const powerLabels:Record<string,[string,LucideIcon,string?]>={
  start:['启动',Play],shutdown:['关机',Power],reboot:['重启',RotateCw],resume:['恢复运行',Play],
  suspend:['暂停',Pause],reset:['强制重置',RotateCcw,'强制重启，未保存的数据将丢失。'],
  stop:['强制停止',Square,'立即断电，未保存的数据将丢失。']
}

export function Guest({resource}: {resource:Resource}) {
  const {open,run,back,resources}=useApp()
  const [tab,select]=useState('overview')
  const [sheet,show]=useState('')
  const [confirmId,confirm]=useState('')
  const close=()=>{show('');confirm('')}
  const base=resourcePath(resource)
  const current=useQuery(base+'/status/current',undefined,10000)
  const config=useQuery<Config>(base+'/config')
  const live=resources.find(r=>r.id===resource.id) ?? resource
  const data=current.data
  const r={...live,...data,vmid:resource.vmid,node:resource.node,type:resource.type} as Resource
  const vm=r.type==='qemu'
  const template=!!+(r.template??config.data?.template??0)
  const paused=['paused','suspended'].includes(r.qmpstatus) || ['paused','suspended'].includes(r.status??'') || r.lock==='suspended'
  const running=r.status==='running'
  const stopped=r.status==='stopped' && !paused
  const active=running||paused
  const id=guestId(r)
  const reload=()=>{config.reload();current.reload()}
  const act=(action:string)=>{
    const [label,,warning]=powerLabels[action]
    void run({title:label+' '+id,detail:warning||r.node,danger:!!warning,path:base+'/status/'+action,after:()=>{reload();close()}})
  }
  const primary=paused?'resume':running?'shutdown':'start'
  const powerMenu=paused?['resume','stop']:running?['shutdown','reboot','suspend',...(vm?['reset']:[]),'stop']:['start']
  const migrated=live.node!==resource.node
  if(migrated) return <Group><Row title={'已迁移到 '+live.node} sub="打开当前位置" onClick={()=>open({kind:'guest',resource:live})}/></Group>
  return <div className="stack">
    <div className="panel pad stack">
      <div className="between">
        <div className="actions">{vm?<Monitor size={20}/>:<Box size={20}/>}<strong>{vm?'QEMU':'LXC'} {r.vmid}</strong><span className="muted">{r.node}</span></div>
        {template?<small>模板</small>:<Status value={paused?'paused':r.status}/>}
      </div>
      {r.lock && <small>锁定 · {r.lock}</small>}
      {template?<Button icon={Copy} variant="primary" onClick={()=>show('clone')}>克隆</Button>:
      <div className="guest-quick">
        <Button icon={Terminal} onClick={()=>open({kind:'console',resource:r})} variant="primary" disabled={!running}>控制台</Button>
        <Button icon={powerLabels[primary][1]} disabled={!active&&!stopped} onClick={()=>act(primary)}>{powerLabels[primary][0]}</Button>
        <Button icon={ChevronDown} aria-label="更多电源选项" onClick={()=>show('power')} disabled={!active&&!stopped}/>
      </div>}
    </div>
    <State error={current.error} retry={current.reload}/>
    <Tabs items={tabs} value={tab} onChange={select}/>
    {tab==='overview' && <>
      {!template && <>
        <div className="guest-usage panel pad">
          <Usage icon={Cpu} label="CPU" ratio={r.cpu} sub={(r.cpus??r.maxcpu??'—')+' 核'}/>
          <Usage icon={MemoryStick} label="内存" ratio={r.maxmem? r.mem/r.maxmem:undefined} sub={bytes(r.mem)+' / '+bytes(r.maxmem)}/>
        </div>
        <Metrics resource={r}/>
      </>}
      <Facts data={{
        '运行时长':duration(r.uptime),'磁盘容量':bytes(r.maxdisk),'磁盘读 / 写':bytes(r.diskread)+' / '+bytes(r.diskwrite),
        '网络收 / 发':bytes(r.netin)+' / '+bytes(r.netout),
        '随节点启动':config.data ? !!+config.data.onboot : undefined,
        ...(r.pool?{'资源池':r.pool}:{}),...(r.tags?{'标签':r.tags.split(';').join(' · ')}:{}),
        ...(config.data?.description?{'备注':config.data.description}:{})
      }}/>
      <Group>
        {running && <Row icon={Network} title="网络地址" sub={vm?'QEMU Guest Agent':undefined} onClick={()=>show('ip')}/>}
        <Row icon={Shield} title="防火墙" onClick={()=>open({kind:'firewall',resource:r})}/>
        <Row icon={HardDrive} title="备份与恢复" onClick={()=>select('backup')}/>
      </Group>
      <Section title="管理">
        <Group>
          {!template && <Row icon={Copy} title="克隆" onClick={()=>show('clone')}/>}
          <Row icon={ArrowRightLeft} title="迁移" onClick={()=>show('migrate')}/>
          {stopped && !template && <Row icon={LayoutTemplate} title="转换为模板" onClick={()=>{
            void run({title:'转换为模板',detail:id+' 转换后不能直接启动，此操作不可撤销。',path:base+'/template',danger:true,after:reload})
          }}/>}
          {stopped && <Row icon={Trash2} title="删除" danger onClick={()=>show('delete')}/>}
        </Group>
      </Section>
    </>}
    {tab==='hardware' && (config.data?<Hardware resource={r} config={config.data} reload={reload}/>:<State {...config} retry={config.reload}/>)}
    {tab==='snapshot' && <Snapshots resource={r}/>}
    {tab==='backup' && <Backup resource={r}/>}
    {sheet==='power' && <Sheet title="电源" onClose={close}>
      <Group>{powerMenu.map(key=><Row key={key} title={powerLabels[key][0]} icon={powerLabels[key][1]} danger={!!powerLabels[key][2]} onClick={()=>act(key)}/>)}</Group>
    </Sheet>}
    {sheet==='ip' && <Addresses base={base} vm={vm} onClose={close}/>}
    {sheet==='clone' && <Clone resource={r} template={template} onClose={close}/>}
    {sheet==='migrate' && <Migrate resource={r} onClose={close}/>}
    {sheet==='delete' && <Sheet title={'删除 '+id} onClose={close}>
      <form className="stack" onSubmit={submit(v=>{
        void run({title:'永久删除 '+id,detail:'配置和关联磁盘将被删除，此操作不可撤销。',danger:true,path:base,method:'DELETE',params:{purge:!!v.purge},after:back})
      })}>
        <Field label={'输入 '+r.vmid+' 确认删除'}><input required inputMode="numeric" value={confirmId} onChange={e=>confirm(e.target.value)}/></Field>
        <Check name="purge">同时移除备份作业、HA 等关联配置</Check>
        <Button type="submit" variant="danger" disabled={confirmId!==String(r.vmid)}>删除</Button>
      </form>
    </Sheet>}
  </div>
}

function Usage({icon:Icon,label,ratio,sub}:{icon:LucideIcon,label:string,ratio?:number,sub:string}) {
  return <div>
    <small><Icon size={16}/> {label}</small>
    <strong>{percent(ratio)}</strong>
    <div><span style={{width:Math.min(100,Math.max(0,(ratio||0)*100))+'%'}}/></div>
    <small>{sub}</small>
  </div>
}

type Address={name:string,'ip-addresses'?:{'ip-address':string,prefix?:number}[],inet?:string,inet6?:string}
function Addresses({base,vm,onClose}:{base:string,vm:boolean,onClose:()=>void}) {
  const query=useQuery(base+(vm?'/agent/network-get-interfaces':'/interfaces'))
  const interfaces:Address[]=(vm?query.data?.result:query.data) || []
  return <Sheet title="网络地址" onClose={onClose}>
    <State {...query} retry={query.reload} empty={!interfaces.length}/>
    <Group>{interfaces.map(i=>{
      const ips=i['ip-addresses']?.map(a=>a['ip-address']+(a.prefix!=null?'/'+a.prefix:''))
      return <Row key={i.name} title={i.name} sub={(ips?.length?ips:[i.inet,i.inet6].filter(Boolean)).join(' · ')||'—'}/>
    })}</Group>
  </Sheet>
}
