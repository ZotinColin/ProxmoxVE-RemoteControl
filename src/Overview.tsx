import {DashboardStorage} from './Preferences'
import {isEnglish,t} from './locale'
import {score,groupNames,tagsOf} from './inventory'
import {useState,useRef} from 'react'
import {Ellipsis,Folder,Network,Table2,List, Box, Check, ChevronDown, ChevronRight, HardDrive, Monitor, MonitorDot, Pin, Search, Server, SlidersHorizontal, X, type LucideIcon} from 'lucide-react'
import {bytes, duration, isGuest, isOn, label, percent, resourcePath, useApp, usePreference, useQuery, type Resource} from './core'
import {Button, Capacity, Field, Group, MetricState, Row, Section, Sheet, State, Status, Tabs, Trend} from './ui'
import {TaskList} from './Tasks'

export const resourceKinds:Record<string,string>={node:'节点',qemu:'虚拟机',lxc:'容器',storage:'存储',pool:'资源池',sdn:'SDN',network:'网络'}
const icons:Record<string,LucideIcon>={node:Server,qemu:Monitor,lxc:Box,storage:HardDrive,pool:Folder,sdn:Network,network:Network}
export const resourceKind=(r:Resource)=>isGuest(r)?'guest':r.type as 'node'|'storage'
function Summary({node,choose}:{node:Resource,choose:()=>void}){
  const {open}=useApp()
  const history=useQuery<any[]>(isOn(node)?resourcePath(node)+'/rrddata':'',{timeframe:'hour',cf:'AVERAGE'},60000)
  return <section className="summary">
    <div className="between">
      <button className="choose" onClick={choose}><Server size={20}/>{node.node}<ChevronDown size={17}/></button>
      <button className="node-link" onClick={()=>open({kind:'node',resource:node})}><Status value={node.status}/><ChevronRight size={16}/></button>
    </div>
    <div className="load-copy"><div><small>{t('CPU 使用率')}</small><strong>{percent(node.cpu)}</strong></div>
      <div><small>{t('过去一小时')}</small><small>{isOn(node)&&node.uptime?t('运行')+' '+duration(node.uptime,isEnglish()):''}</small></div></div>
    {history.data?<><Trend data={history.data}/><MetricState query={history}/></>:
      <div className="chart-error">{isOn(node)?<MetricState query={history}/>:<small>{t('节点离线')}</small>}</div>}
    <div className="gauge-pair"><Gauge name={t('内存')} current={node.mem} max={node.maxmem}/><Gauge name={t('根分区')} current={node.disk} max={node.maxdisk}/></div>
  </section>
}
function Gauge({name,current,max}:{name:string,current:number,max:number}){
  const n=current/max
  return <div><div className="between"><small>{name}</small><b>{percent(n)}</b></div><div className="meter"><span style={{width:(!Number.isFinite(n)?0:Math.min(100,n*100))+'%'}}/></div>
    <small><Capacity current={current} max={max}/></small></div>
}
function ResourceList({items,pins}:{items:Resource[],pins:string[]}){
  const {open}=useApp()
  return <Group>{items.map(r=>{
    const Icon=r.template?MonitorDot:icons[r.type]
    return <button type="button" key={r.id} className="row resource" onClick={()=>open({kind:resourceKind(r),resource:r})}>
      <span className="tile"><Icon size={21}/></span><span className="row-copy"><span>{label(r)}{pins.includes(r.id)&&<Pin size={13}/>}</span>
        <small>{r.type==='node'?r.maxcpu+' 核 · '+bytes(r.maxmem):[r.vmid||r.plugintype,r.node].filter(Boolean).join(' · ')}</small></span>
      {r.template?<small>{t('模板')}</small>:<Status value={r.status}/>}<ChevronRight size={16} className="chev"/>
    </button>
  })}</Group>
}
export function Overview({browse,pins}:{browse:(kind:string)=>void,pins:string[]}){
  const {resources,profile}=useApp()
  const [pick,show]=useState(false)
  const [selected,select]=usePreference('node.'+profile.id,'')
  const nodes=resources.filter(r=>r.type==='node')
  const node=nodes.find(n=>n.node===selected)??nodes.find(isOn)??nodes[0]
  const pinned=resources.filter(r=>pins.includes(r.id))
  const items=pinned.length?pinned:resources.filter(isGuest).sort((a,b)=>Number(isOn(b))-Number(isOn(a))).slice(0,4)
  return <div className="overview">
    <div className="stack">
      {node&&<Summary node={node} choose={()=>show(true)}/>}
      <div className="totals panel">{['qemu','lxc','storage'].map(k=>{
        const Icon=icons[k], all=resources.filter(r=>r.type===k&&!r.template)
        return <button key={k} aria-label={resourceKinds[k]+'，'+(k==='storage'?'可用':'运行中')+' '+all.filter(isOn).length+'，共 '+all.length} onClick={()=>browse(k)}><span><Icon size={17}/>{t(resourceKinds[k])}</span>
        <b>{all.filter(isOn).length}<small> / {all.length}</small></b></button>
      })}</div>
    </div>
    <div className="stack">
      {!!items.length&&<Section title={pinned.length?'已置顶':'实例'} action={<Button variant="plain" onClick={()=>browse('all')}>{t('全部资源')} <ChevronRight size={15}/></Button>}>
        <ResourceList items={items} pins={pins}/></Section>}
    </div>
    <div className="stack">
      <DashboardStorage/>
      <Section title="最近任务"><TaskList short/></Section>
    </div>
    {pick&&<Sheet title="切换节点" onClose={()=>show(false)}><Group>
      {nodes.map(r=><Row key={r.id} icon={Server} title={r.node} sub={<Status value={r.status}/>} end={r.id===node.id?<Check/>:percent(r.cpu)} onClick={()=>{select(r.node);show(false)}}/>)}
    </Group></Sheet>}
  </div>
}

export function Inventory({kind,change,pins,focus}:{kind:string,change:(k:string)=>void,pins:string[],focus:boolean}){
  const {resources,open,run,permissions:{can}}=useApp()
  const cluster=useQuery<Resource[]>('/cluster/status')
  const [query,search]=useState(''),[node,host]=useState(''),[state,status]=useState(''),[filter,show]=useState(false)
  const [sort,order]=usePreference('inventory.sort','id'),[mode,group]=usePreference('inventory.group','')
  const [templates,last]=usePreference('inventory.templates',true),[split,separate]=usePreference('inventory.split',true)
  const [nested,nest]=usePreference('inventory.nested',true),[table,compare]=usePreference('inventory.table',false)
  const [limit,more]=useState(60),[menu,showMenu]=useState<Resource>()
  const [scope,restrict]=useState('')
  const doubleTap=useRef(0)
  const list=resources.filter(r=>resourceKinds[r.type]&&(kind==='all'||r.type===kind)&&(!node||node===r.node)
    &&(!state||(state==='on'?isOn(r):state==='off'?!isOn(r):state==='template'?r.template:pins.includes(r.id)))
    &&(!scope||groupNames(r,mode,split,resourceKinds).some(k=>k===scope||mode==='pool'&&nested&&k.startsWith(scope+'/'))))
    .map(r=>({r,n:score(r,query)})).filter(x=>x.n>=0).sort(({r:a,n},{r:b,n:m})=>m-n||
      Number(pins.includes(b.id))-Number(pins.includes(a.id))||
      (templates?Number(!!a.template)-Number(!!b.template):0)||
      (split&&isGuest(a)&&isGuest(b)?a.type.localeCompare(b.type):0)||
      (sort==='name'?label(a).localeCompare(label(b)):sort==='id'?(a.vmid??0)-(b.vmid??0):(b[sort]??0)-(a[sort]??0))).map(x=>x.r)
  const groups=new Map<string,Resource[]>()
  for(const r of list.slice(0,limit))for(const name of groupNames(r,mode,split,resourceKinds)){
    if(scope&&name!==scope&&mode!=='pool')continue
    if(!groups.has(name))groups.set(name,[])
    groups.get(name)!.push(r)
  }
  function visit(r:Resource,initial?:string){
    if(r.type==='sdn'||r.type==='network'){
      const network=(r.network||r.id).split('/')
      const index=network.indexOf('vnet')
      open({kind:'more',category:'sdn',initial:r.sdn?'zone/'+r.sdn:'vnet/'+(index>=0?network[index+2]:network.at(-1))})
    }
    else if(r.type==='pool')open({kind:'datacenter',initial:'pools/'+r.pool})
    else open({kind:resourceKind(r),resource:r,initial})
  }
  const canView=(r:Resource)=>isGuest(r)&&!r.template&&can('/vms/'+r.vmid,'VM.Console')
  function result(r:Resource){
    const Icon=r.template?MonitorDot:icons[r.type]
    const title=label(r)||r.pool||r.sdn||r.id
    return <div key={r.id} className="inventory-item">
      <button className="row resource" data-result onClick={e=>{
        if(e.detail===0||!canView(r))visit(r)
        else if(e.detail===1)doubleTap.current=window.setTimeout(()=>visit(r),245)
        else {clearTimeout(doubleTap.current);open({kind:'console',resource:r})}
      }} onContextMenu={e=>{e.preventDefault();showMenu(r)}}>
        <span className="tile"><Icon size={21}/></span><span className="row-copy"><span>{title} {pins.includes(r.id)&&<Pin size={13}/>}</span>
        <small>{[r.vmid??r.plugintype,r.type==='node'?r.maxcpu+' 核':r.node,r.type==='storage'&&r.maxdisk?percent(r.disk/r.maxdisk):''].filter(Boolean).join(' · ')}</small>
        {r.tags&&<small className="tree-tags">{tagsOf(r).map(t=><span key={t}><i style={{background:'hsl('+Array.from(t).reduce((v,c)=>(v*31+c.charCodeAt(0))%360,0)+' 60% 53%)'}}/>{t}</span>)}</small>}</span>
        {r.template?<small>{t('模板')}</small>:r.status&&<Status value={r.status}/>}</button>
      <Button variant="plain" icon={Ellipsis} aria-label={title+' 快捷命令'} onClick={()=>showMenu(r)}/>
    </div>
  }
  function render(items:Resource[]){
    if(!table)return <Group>{items.map(result)}</Group>
    return <div className="panel compare"><table><thead><tr>{['对象','节点','状态','CPU','内存 / 总量','已用 / 磁盘','接收 / 发送','HA','锁','标签'].map(t=><th key={t}>{t}</th>)}</tr></thead><tbody>
      {items.map(r=><tr key={r.id}><th><button data-result onClick={()=>visit(r)}>{label(r)||r.id}</button><Button icon={Ellipsis} aria-label="快捷命令" variant="plain" onClick={()=>showMenu(r)}/></th>
        {[r.node,r.status,percent(r.cpu),bytes(r.mem)+' / '+bytes(r.maxmem),bytes(r.disk)+' / '+bytes(r.maxdisk),bytes(r.netin)+' / '+bytes(r.netout),r.hastate,r.lock,r.tags].map((v,i)=><td key={i}>{v||'—'}</td>)}</tr>)}
    </tbody></table></div>
  }
  const clear=()=>{host('');status('');search('');restrict('')}
  function branch(name:string,children:React.ReactNode,count:number,indent=false){
    return <details key={name} className={'resource-tree'+(indent?' nested':'')} open>
      <summary>{name} <small>{count}</small><Button icon={Search} aria-label={'在 '+name+' 内搜索'} variant="plain" onClick={e=>{e.preventDefault();restrict(name);document.querySelector<HTMLInputElement>('.search-line input')?.focus()}}/></summary>{children}</details>
  }
  function tree(parent=''):React.ReactNode{
    const entries=[...groups.keys()]
    const all=new Set(entries)
    if(mode==='pool'&&nested)for(const key of entries)for(let i=key.indexOf('/');i>0;i=key.indexOf('/',i+1))all.add(key.slice(0,i))
    return [...all].sort().filter(name=>mode!=='pool'||!nested||name.split('/').slice(0,-1).join('/')===parent).map(name=>{
      const items=groups.get(name)??[]
      const kids=mode==='pool'&&nested&&entries.some(k=>k.startsWith(name+'/'))
      if(!name)return <div key="all">{render(items)}</div>
      return branch(name,<>{!!items.length&&render(items)}{kids&&tree(name)}</>,items.length,!!parent)
    })
  }
  return <div className="stack" onKeyDown={e=>{
    const rows=[...e.currentTarget.querySelectorAll<HTMLButtonElement>('[data-result]')].filter(b=>b.offsetWidth)
    const i=rows.findIndex(b=>b===e.target)
    if(['ArrowUp','ArrowDown'].includes(e.key)){
      e.preventDefault()
      if(i===0&&e.key==='ArrowUp')e.currentTarget.querySelector('input')?.focus()
      else rows[i<0?0:(i+(e.key==='ArrowUp'?-1:1))%rows.length]?.focus()
    }else if(e.key==='Enter'&&e.target instanceof HTMLInputElement&&list[0])visit(list[0])
    else if(e.key==='Escape'){clear();(e.target as HTMLElement).blur()}
  }}>
    <div className="search-line"><div><Search size={19}/><input aria-label="搜索资源" autoFocus={focus} type="search" value={query} onChange={e=>search(e.target.value)} placeholder={t('名称、ID、节点或标签')}/></div>
      <Button icon={SlidersHorizontal} aria-label="筛选" variant={node||state||sort!=='id'?'primary':'soft'} onClick={()=>show(true)}/></div>
    <Tabs items={Object.entries({all:'全部',...resourceKinds}).map(([value,label])=>({value,label}))} value={kind} onChange={change}/>
    <div className="between inventory-bar"><select aria-label="资源视图" className="tree-mode" value={mode} onChange={e=>{group(e.target.value);restrict('')}}>
      {Object.entries({'':'列表',node:'按节点',type:'按类型',pool:'按资源池',tags:'按标签'}).map(([v,name])=><option key={v} value={v}>{t(name)}</option>)}</select>
      <small>{scope||cluster.data?.find(x=>x.type==='cluster')?.name} · {list.length} 项</small>
      {(query||node||state||scope)&&<Button icon={X} aria-label="清除筛选" variant="plain" onClick={clear}/>}
      <Button variant="plain" icon={table?List:Table2} aria-label={table?'切换列表':'横向比较'} onClick={()=>compare(!table)}/></div>
    {tree()}
    {limit<list.length&&<Button onClick={()=>more(limit+60)}>加载更多</Button>}
    {!list.length&&<div className="state">{t('未找到匹配的资源')}</div>}
    {filter&&<Sheet title="筛选与排序" onClose={()=>show(false)} footer={<><Button onClick={()=>{clear();order('id');last(true);separate(true);nest(true)}}>重置</Button><Button variant="primary" onClick={()=>show(false)}>查看 {list.length} 项</Button></>}>
      <div className="stack">
        <Field label="节点"><select value={node} onChange={e=>host(e.target.value)}><option value="">全部节点</option>{[...new Set(resources.map(r=>r.node).filter(Boolean))].map(n=><option key={n}>{n}</option>)}</select></Field>
        <Field label="状态"><select value={state} onChange={e=>status(e.target.value)}><option value="">全部</option><option value="on">在线 / 运行中</option><option value="off">离线 / 已停止</option><option value="template">模板</option><option value="pin">已置顶</option></select></Field>
        <Field label="排序"><select value={sort} onChange={e=>order(e.target.value)}><option value="id">ID</option><option value="name">名称</option><option value="cpu">CPU 从高到低</option><option value="mem">内存从高到低</option><option value="disk">磁盘从高到低</option></select></Field>
        <label className="actions"><input type="checkbox" checked={split} onChange={e=>separate(e.target.checked)}/>分开排列虚拟机与容器</label>
        <label className="actions"><input type="checkbox" checked={templates} onChange={e=>last(e.target.checked)}/>模板排在末尾</label>
        <label className="actions"><input type="checkbox" checked={nested} onChange={e=>nest(e.target.checked)}/>嵌套资源池</label>
      </div>
    </Sheet>}
    {menu&&<Sheet title={label(menu)||menu.id} onClose={()=>showMenu(undefined)}><Group>
      <Row title="查看详情" sub={menu.id} onClick={()=>{showMenu(undefined);visit(menu)}}/>
      {canView(menu)&&<Row title="控制台" onClick={()=>{showMenu(undefined);open({kind:'console',resource:menu})}}/>}
      {isGuest(menu)&&<>
        {Object.entries({hardware:'配置',snapshot:'快照',backup:'备份与恢复'}).filter(([k])=>!menu.template||k!=='snapshot').map(([k,t])=><Row key={k} title={t} onClick={()=>{showMenu(undefined);visit(menu,k)}}/>)}
        {!menu.template&&can('/vms/'+menu.vmid,'VM.PowerMgmt')&&<Row title={isOn(menu)?'正常关机':'启动'} onClick={()=>{
          showMenu(undefined);void run({title:(isOn(menu)?'正常关机 ':'启动 ')+label(menu),detail:menu.id+' · '+menu.node,path:resourcePath(menu)+'/status/'+(isOn(menu)?'shutdown':'start')})
        }}/>}
      </>}
      {menu.node&&<Row title="历史任务" onClick={()=>{showMenu(undefined);open({kind:'tasks',node:menu.node,vmid:menu.vmid})}}/>}
    </Group></Sheet>}
  </div>
}
