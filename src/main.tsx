import {t} from './locale'
import {Preferences,ServerVersion} from './Preferences'
import {Floating} from './Floating'
import {openSession,selectMode,type Session as ConsoleSession,type ConsolePage} from './console/sessions'
import {sessionName,type Viewer} from './consoleModel'
import {locationFor,pageFor} from './routes'
import {lazy, Suspense, useEffect, useLayoutEffect, useRef, useState} from 'react'
import {createRoot} from 'react-dom/client'
import {
  ArrowLeft, ChevronDown as Collapse, Archive, Box, Boxes, ChevronDown, ClipboardList, Database, ExternalLink, FileClock,
  HardDrive, HeartPulse, LayoutDashboard, LogOut, Maximize2, Monitor, Pin, PinOff, Plus, RefreshCw,
  Repeat2, Search, Server, Settings2, ShieldCheck, Users, type LucideIcon
} from 'lucide-react'
import {api, clock, Context, label, native, setDemo, taskNode, useApp, usePreference, useQuery, type Operation, type Page, type Profile} from './core'
import {Button, Field, Group, Row, Section, Sheet, State, Tabs} from './ui'
import {closeSheet, Login, Logo} from './Login'
import {Inventory, Overview} from './Overview'
import {Activity, TaskDetail, TaskList} from './Tasks'
import {categories} from './categories'
import './infra/infra.css'
import './theme.css'
import './app.css'
import './guest/guest.css'
import './glass.css'
import {access,type Permissions} from './permissions'
import {glint,useLens} from './glass'
import {GlassOptic,watchGlass} from './GlassOptic'
const Guest=lazy(()=>import('./guest').then(m=>({default:m.Guest})))
const CreateGuest=lazy(()=>import('./guest/create').then(m=>({default:m.CreateGuest})))
const Restore=lazy(()=>import('./guest/create').then(m=>({default:m.Restore})))
const Datacenter=lazy(()=>import('./infra').then(m=>({default:m.Datacenter})))
const NodeDetail=lazy(()=>import('./infra/NodeDetail').then(m=>({default:m.NodeDetail})))
const StorageDetail=lazy(()=>import('./infra/Storage').then(m=>({default:m.StorageDetail})))
const Firewall=lazy(()=>import('./infra/Firewall').then(m=>({default:m.Firewall})))
const Extensions=lazy(()=>import('./Extensions').then(m=>({default:m.Extensions})))
const Console=lazy(()=>import('./Console'))

const destinations=[
  ['home','概览',LayoutDashboard],['inventory','资源',Boxes],['tasks','任务',ClipboardList],['manage','管理',Settings2]
] as const
type Tab=typeof destinations[number][0]
const sections:Record<string,[string,LucideIcon]>={
  overview:['数据中心',Server],storage:['存储配置',Database],backup:['备份计划',Archive],replication:['复制计划',Repeat2],ha:['高可用',HeartPulse],
  pools:['资源池',Boxes],access:['用户与权限',Users],firewall:['防火墙',ShieldCheck],log:['集群日志',FileClock],
}
function title(page:Page){
  switch(page.kind){
    case 'datacenter':return page.initial?.startsWith('pools/')?page.initial.slice(6):sections[page.initial||'overview'][0]
    case 'more':return categories[page.category][0]
    case 'tasks':return '任务历史 · '+(page.vmid||page.node)
    case 'task':return '任务详情'
    case 'create':return page.type==='qemu'?'创建虚拟机':'创建容器'
    case 'restore':return '恢复备份'
    case 'console':return '控制台 · '+label(page.resource)
    case 'firewall':return '防火墙 · '+label(page.resource)
    default:return label(page.resource)
  }
}
function Details({page:p}:{page:Page}){
  switch(p.kind){
    case 'guest':return <Guest resource={p.resource} initial={p.initial}/>
    case 'firewall':return <Firewall resource={p.resource}/>
    case 'storage':return <StorageDetail resource={p.resource} initial={p.initial}/>
    case 'node':return <NodeDetail resource={p.resource} initial={p.initial}/>
    case 'create':return <CreateGuest type={p.type} node={p.node}/>
    case 'restore':return <Restore type={p.type} node={p.node} volume={p.volume}/>
    case 'tasks':return <TaskList host={p.node} vmid={p.vmid}/>
    case 'task':return <TaskDetail node={p.node} upid={p.upid}/>
    case 'console':return <Suspense fallback={<State loading/>}><Console resource={p.resource} cmd={p.cmd} opts={p.opts}/></Suspense>
    case 'datacenter':return <Datacenter initial={p.initial}/>
    case 'more':return <Extensions category={p.category} initial={p.initial}/>
  }
}
function Management({settings,browse}:{settings:()=>void,browse:(k:string)=>void}){
  const {open,profile,demo,toast,permissions:{can,any}}=useApp()
  const version=useQuery('/version')
  const [term,search]=useState('')
  const keywords:Record<string,string>={
    overview:'选项 集群 仲裁',storage:'NFS LVM PBS CIFS 目录',access:'API 令牌 用户组 角色 ACL 密码',backup:'定时 还原',
    ha:'HA 规则 组',firewall:'安全组 IP 集合 规则 日志',disks:'ZFS LVM Thin 目录 磁盘',ceph:'OSD MDS CephFS 存储池',
    sdn:'SDN VNet IPAM 子网 控制器 区域',mapping:'PCI USB 目录',auth:'ACME 订阅 双因素 LDAP 认证域',
    notifications:'SMTP Webhook Gotify Sendmail',metrics:'Graphite InfluxDB OpenTelemetry',node:'节点 系统 网络 服务 磁盘 硬件 终端 DNS 日志 更新 硬件'
  }
  const matches=([key,[name]]:[string,[string,LucideIcon]])=>[name,t(name),key,keywords[key]].join(' ').toLowerCase().includes(term.trim().toLowerCase())
  const audit=can('/','Sys.Audit')
  const allowed=([key]:[string,unknown])=>{
    if(['backup','pools','replication','ha','firewall','sdn','notifications','metrics','ceph'].includes(key))return audit
    if(key==='storage')return audit||any('/storage','Datastore.Allocate')
    if(key==='mapping')return ['Mapping.Audit','Mapping.Use','Mapping.Modify'].some(p=>any('/mapping',p))
    return true
  }
  const groups=Object.entries(sections).filter(allowed).filter(matches),advanced=Object.entries(categories).filter(allowed).filter(matches)
  const node=matches(['node',['节点与系统',HardDrive]])
  return <div className="stack">
    <Group><Row title={profile.name} sub={profile.user+' · '+(demo?t('演示集群'):profile.url)} icon={Server} onClick={settings} end={version.data?.version&&'PVE '+version.data.version}/></Group>
    <input aria-label="搜索管理功能" type="search" placeholder={t('搜索管理功能')} value={term} onChange={e=>search(e.target.value)}/>
    {(node||!!groups.length)&&<Section title="集群"><Group>
      {node&&<Row title={t('节点与系统')} icon={HardDrive} onClick={()=>browse('node')}/>}
      {groups.map(([initial,[text,icon]])=><Row key={initial} icon={icon} title={t(text)} onClick={()=>open({kind:'datacenter',initial})}/>)}
    </Group></Section>}
    {!!advanced.length&&<Section title="高级管理"><Group>
      {advanced.map(([category,[text,icon]])=><Row key={category} icon={icon} title={t(text)} onClick={()=>open({kind:'more',category})}/>)}
    </Group></Section>}
    {!node&&!groups.length&&!advanced.length&&<div className="state">未找到管理功能</div>}
    <Group>
      {!demo&&<Row icon={ExternalLink} title="在浏览器打开 PVE" onClick={()=>native('openWeb').catch(e=>toast(e.message))}/>}
      <Row title={t('连接与外观')} icon={Settings2} onClick={settings}/>
    </Group>
    <small className="version">PVE Remote · {import.meta.env.VITE_APP_VERSION || '0.1.1'}</small>
  </div>
}

type Pending={op:Operation,resolve:(ok:boolean)=>void}
function Session({profile,demo,logout,theme,onTheme}:{profile:Profile,demo:boolean,logout:()=>void,theme:string,onTheme:(s:string)=>void}){
  const [language,setLanguage]=usePreference('login-language','zh')
  const [sessions,connect]=useState<ConsoleSession[]>([])
  const remote=sessions.at(-1)
  const [floating,setFloat]=useState(false)
  const [future,forward]=useState<Page[]>([])
  const [generation,remount]=useState(0)
  const [dockHidden,hideDock]=useState(false)
  const pref=(key:string,fallback:number)=>Number(localStorage.getItem(key)??fallback)
  const dock=dockHidden||remote&&!floating?0:pref('log.height',0)
  const [interval,auto]=usePreference('poll',15)
  const rights=useQuery<Permissions>(demo?'':'/access/permissions',undefined,60000)
  const permissions=access(rights.data)
  const [leaving,leave]=useState(false)
  const resources=useQuery<any[]>('/cluster/resources',undefined,interval*1000)
  const [tab,choose]=useState<Tab>('home'),[kind,filter]=useState('all'),[focus,find]=useState(false)
  const [stack,pages]=useState<{page:Page,previousY:number}[]>([])
  const [modal,sheet]=useState(''),[pending,confirm]=useState<Pending>()
  const [pins,pin]=usePreference<string[]>('pins.'+profile.id,[])
  const [busy,working]=useState(false),[error,fail]=useState(''),[message,notify]=useState('')
  const [tick,redraw]=useState(0)
  const timer=useRef<number>(0),restore=useRef<number|null>(null)
  const app=useRef<HTMLDivElement>(null)
  const activeView=()=>app.current?.querySelector<HTMLElement>(':scope > main:not([hidden])')
  const page=stack.at(-1)?.page
  const target=page&&'resource' in page&&['guest','node','storage'].includes(page.kind)?page.resource:undefined
  const lens=useLens((page?'':tab)+generation)
  const showDock=dock>0&&(tab!=='tasks'||!!page)
  const [solid,reduce]=usePreference('solid',false)
  useLayoutEffect(()=>{document.documentElement.classList.toggle('solid',solid)},[solid])
  useLayoutEffect(()=>{
    const root=document.documentElement
    root.dataset.columns=JSON.parse(localStorage.getItem('overview.cols')||'"auto"')
    root.style.setProperty('--rail',pref('nav.width',84)+'px')
    root.style.setProperty('--object-width',pref('inventory.width',150)+'px')
    root.lang=language==='en'?'en':'zh-CN'
  },[tick,language])
  useLayoutEffect(()=>{
    if(!solid)return watchGlass(app.current!)
  },[solid,generation,showDock,stack.length,tab])
  const pinned=target&&pins.includes(target.id)
  function toast(text:string){notify(text);clearTimeout(timer.current);timer.current=window.setTimeout(()=>notify(''),3000)}
  function go(t:Tab){forward([]);find(false);choose(t);pages([]);restore.current=null;activeView()?.scrollTo(0,0)}
  function browse(k:string,search=false){go('inventory');filter(k);find(search)}
  useEffect(()=>{
    const shortcut=(e:KeyboardEvent)=>{
      if(modal||pending||remote||document.querySelector('dialog[open]')||
        (e.target instanceof HTMLElement&&e.target.matches('input,textarea,select,[contenteditable]')))return
      if(e.altKey&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey){
        if(e.key==='ArrowRight'&&future.length){e.preventDefault();redo()}
        if(e.key==='ArrowLeft'&&page){e.preventDefault();back()}
        return
      }
      if(e.key==='/'||e.ctrlKey&&e.shiftKey&&e.key.toLowerCase()==='f'){
        e.preventDefault();browse('all',true)
        requestAnimationFrame(()=>document.querySelector<HTMLInputElement>('.search-line input')?.focus())
      }
    }
    window.addEventListener('keydown',shortcut)
    return ()=>window.removeEventListener('keydown',shortcut)
  })
  function startConsole(page:ConsolePage,mode?:Viewer){
    const next=openSession(sessions,page,mode)
    if(!next){toast('已打开两个会话。请先关闭其中一个。');return}
    sheet('');setFloat(false);connect(next)
  }
  function open(p:Page,redo=false){
    if(p.kind==='console'){startConsole(p);return}
    if(!redo)forward([])
    const previousY=restore.current??activeView()?.scrollTop??0
    restore.current=null
    pages(s=>[...s,{page:p,previousY}]);sheet('')
  }
  function back(){if(page)forward(v=>[page,...v]);popPage()}
  function closeRemote(){leave(false);connect(list=>list.slice(0,-1));setFloat(false)}
  function requestClose(){if(demo)closeRemote();else leave(true)}
  function updateView(id:string,section:string){
    pages(list=>list.map((entry,i)=>{
      const p=entry.page
      if(i===list.length-1&&'resource' in p&&p.resource.id===id&&p.kind!=='console')return {...entry,page:{...p,initial:section}}
      return entry
    }))
  }
  const routed=useRef(false)
  useEffect(()=>{
    if(!resources.data)return
    function read(){
      const state=pageFor(location.hash,resources.data!,Object.keys(sections),Object.keys(categories))
      go(state.tab)
      if(state.page)open(state.page)
    }
    if(!routed.current){
      routed.current=true
      if(location.hash.startsWith('#tab='))read()
    }
    window.addEventListener('hashchange',read)
    return ()=>window.removeEventListener('hashchange',read)
  },[resources.data])
  useEffect(()=>{
    if(!routed.current)return
    const route=locationFor(tab,page)
    history.replaceState(null,'',route)
  },[tab,page])
  function redo(){
    if(!future.length)return
    forward(future.slice(1));open(future[0],true)
  }
  function popPage(){leave(false);restore.current=stack.at(-1)?.previousY??0;pages(s=>s.slice(0,-1))}
  useLayoutEffect(()=>{
    activeView()?.scrollTo(0,restore.current??0);restore.current=null
  },[stack.length])
  useEffect(()=>{
    window.appBack=()=>{
      if(closeSheet())return true
      const exitFull=document.querySelector<HTMLButtonElement>('[data-exit-full]')
      if(exitFull)exitFull.click()
      else if(remote&&!floating)requestClose()
      else if(page)back()
      else if(tab!=='home')go('home')
      else if(remote)requestClose()
      else return false
      return true
    }
  })
  const [check,verify]=useState(''),[remaining,countdown]=useState(0)
  useEffect(()=>{
    if(!remaining)return
    const t=window.setTimeout(()=>countdown(n=>n-1),1000)
    return ()=>clearTimeout(t)
  },[remaining,pending])
  const run=(op:Operation)=>new Promise<boolean>(resolve=>{fail('');verify('');countdown(op.delay??0);confirm({op,resolve})})
  function cancel(){if(!busy){pending?.resolve(false);confirm(undefined)}}
  async function execute(){
    if(!pending||busy||demo||remaining>0||(pending.op.verify&&check!==pending.op.verify))return
    const {op,resolve}=pending
    working(true);fail('')
    try{
      await op.preflight?.()
      const result=await api(op.path,op.method??'POST',op.params)
      confirm(undefined);resolve(true);resources.reload();op.result?.(result);op.after?.()
      if(!op.stay&&typeof result==='string'&&result.startsWith('UPID:'))open({kind:'task',node:taskNode(result),upid:result})
      else toast('操作已提交')
    }catch(err){fail((err as Error).message)}
    finally{working(false)}
  }
  const {data=[],loading,updated}=resources
  const refreshed=updated?clock(updated,true):''
  const ctx={profile,demo,permissions,updateView,open,back,toast,resources:data,refresh:resources.reload,run}
  const rootTitle=destinations.find(([k])=>k===tab)![1]
  return <Context.Provider value={ctx}>
    <div key={generation} ref={app} className="app" inert={!!remote&&!floating}>
      <header className="app-bar" onPointerDown={glint} onPointerMove={e=>{if(e.buttons)glint(e)}}>
        {page?<><Button variant="plain" aria-label="返回" icon={ArrowLeft} onClick={back}/><h1>{t(title(page))}</h1>
          {page.kind!=='console'&&<Button variant="plain" icon={ClipboardList} aria-label="任务与日志" onClick={()=>sheet('activity')}/>}
          {target&&<Button variant="plain" aria-label={pinned?'取消置顶':'置顶'} icon={pinned?PinOff:Pin} onClick={()=>{pin(pinned?pins.filter(k=>k!==target.id):[...pins,target.id]);toast(pinned?'已取消置顶':'已置顶到概览')}}/>}</>:<>
          {tab==='home'?<button className="server-switch" onClick={()=>sheet('settings')}><Logo/><span>
            <strong><span>{profile.name}</span><ChevronDown size={16}/></strong>
            <small><i className={'dot'+(resources.error?' bad':'')}/>{demo?t('演示集群'):t(resources.error?'更新失败':updated?'已连接':'连接中')}
              {refreshed&&<span className="refresh-time"> · {refreshed.slice(0,5)}<span>{refreshed.slice(5)}</span></span>}
            </small>
          </span></button>:<h1>{t(rootTitle)}</h1>}
          {tab==='home'&&<Button variant="plain" icon={Search} aria-label="搜索" onClick={()=>browse('all',true)}/>}
          {tab!=='tasks'&&<Button variant="plain" className={loading?'spin':''} icon={RefreshCw} aria-label="刷新" onClick={()=>{resources.reload();redraw(t=>t+1)}}/>}
          {(tab==='home'||tab==='inventory')&&<Button className="add" icon={Plus} aria-label="创建" onClick={()=>sheet('create')}/>}
        </>}
        {!solid&&<GlassOptic bar="top"/>}
      </header>
      <main hidden={!!page}>
        <State loading={loading&&!resources.data} error={resources.error} retry={resources.reload}/>
        {resources.error&&<Button icon={Server} onClick={()=>sheet('settings')}>连接设置</Button>}
        {tab==='home'&&resources.data&&<Overview key={tick} browse={browse} pins={pins}/>}
        {tab==='inventory'&&<Inventory key={tick} kind={kind} change={filter} pins={pins} focus={focus}/>}
        {tab==='tasks'&&<Activity/>}
        {tab==='manage'&&<Management key={tick} settings={()=>sheet('settings')} browse={browse}/>}
      </main>
      {stack.map(({page:p},index)=><main key={index} hidden={p!==page} className="details"><Suspense fallback={<State loading/>}><Details page={p}/></Suspense></main>)}
      {showDock&&<aside className="panel activity-dock" style={{height:dock}}>
        <div className="between">
          <button className="dock-open" aria-haspopup="dialog" onClick={()=>sheet('activity')}>
            <strong>{t('任务与日志')}</strong><Maximize2 size={16}/>
          </button>
          <Button variant="plain" icon={Collapse} aria-label="收起日志" onClick={()=>hideDock(true)}/>
        </div>
        <Activity/>
      </aside>}
      {!page&&<nav ref={lens} onPointerDown={glint} aria-label="主导航">
        {destinations.map(([k,name,Icon])=><button key={k} aria-current={tab===k?'page':undefined} onClick={()=>k==='inventory'?browse('all'):go(k)}><span><Icon size={22}/></span>{t(name)}</button>)}
        {!solid&&<><GlassOptic bar="nav"/><GlassOptic bar="thumb"/></>}
      </nav>}
    </div>
    {remote&&<Floating floating={floating} setFloat={setFloat} close={requestClose} sessions={sessions}
      start={startConsole} swap={()=>connect(list=>[...list].reverse())}
      choose={(key,mode)=>connect(list=>selectMode(list,key,mode))}>
      {item=><Details page={item.page}/>}
    </Floating>}
    {!remote&&<ServerVersion reload={()=>{remount(v=>v+1);resources.reload();rights.reload()}}/>}
    {leaving&&<Sheet title="断开控制台连接？" onClose={()=>leave(false)} footer={<><Button onClick={()=>leave(false)}>继续使用</Button><Button variant="danger" onClick={closeRemote}>断开连接</Button></>}>
      <p>{remote&&sessionName(remote)}<br/>终端中的前台进程可能随连接结束。</p>
      {sessions.length>1&&<small>另一个会话会保留。</small>}
    </Sheet>}
    {modal==='activity'&&<Sheet title="任务与日志" onClose={()=>sheet('')}><Activity/></Sheet>}
    {modal==='create'&&<Sheet title="创建" onClose={()=>sheet('')}><Group>
      <Row icon={Monitor} title={t('虚拟机')} sub="QEMU / KVM" onClick={()=>open({kind:'create',type:'qemu'})}/>
      <Row icon={Box} title={t('容器')} sub="LXC" onClick={()=>open({kind:'create',type:'lxc'})}/>
    </Group></Sheet>}
    {modal==='settings'&&<Sheet title={t('连接与外观')} onClose={()=>sheet('')}><div className="stack">
      <div><strong>{profile.name}</strong><p className="muted">{profile.user} · {demo?t('演示集群'):profile.url}</p></div>
      <Field label="主题"><Tabs value={theme} onChange={onTheme} items={[{value:'auto',label:'跟随系统'},{value:'light',label:'浅色'},{value:'dark',label:'深色'}]}/></Field>
      <button type="button" className="between transparency" role="switch" aria-checked={solid} onClick={()=>reduce(!solid)}>
        {t('降低透明度')}<span aria-hidden="true"/>
      </button>
      <Field label="资源自动刷新"><select value={interval} onChange={e=>auto(+e.target.value)}>{[0,5,15,30,60].map(n=><option key={n} value={n}>{n?n+(language==='en'?' s':' 秒'):t('手动')}</option>)}</select></Field>
      <Preferences language={language} setLanguage={setLanguage} refresh={()=>{redraw(v=>v+1);hideDock(false)}} close={()=>sheet('')}/>
      <Button icon={LogOut} onClick={logout}>{t(demo?'退出演示':'断开并切换服务器')}</Button>
    </div></Sheet>}
    {pending&&<Sheet title={pending.op.title} onClose={cancel} footer={<>
      <Button disabled={busy} onClick={cancel}>取消</Button><Button variant={pending.op.danger?'danger':'primary'} disabled={busy||demo||remaining>0||!!pending.op.verify&&check!==pending.op.verify} onClick={execute}>{busy?'提交中…':remaining?'请核对 · '+remaining+' 秒':'确认执行'}</Button>
    </>}><div className="stack">
      <p style={{whiteSpace:'pre-line'}}>{pending.op.detail||profile.name}</p>
      {pending.op.detail&&<small>{profile.name} · {profile.user}</small>}
      {pending.op.verify&&<Field label={'输入 '+pending.op.verify+' 以确认'}><input value={check} inputMode={/^\d+$/.test(pending.op.verify)?'numeric':'text'} onChange={e=>verify(e.target.value)} autoComplete="off" disabled={busy}/></Field>}
      {demo&&<p className="muted">演示集群仅供查看，未提交更改。</p>}
      {error&&<p role="alert" className="danger-text">{error}</p>}
    </div></Sheet>}
    {message&&<div role="status" className="toast">{message}</div>}
  </Context.Provider>
}
function App(){
  const interrupted=useRef<{id:string,user:string,route:string}|null>(null)
  const [active,connect]=useState<{profile:Profile,demo:boolean}>()
  const [theme,onTheme]=usePreference('theme','auto')
  useLayoutEffect(()=>{
    const system=matchMedia('(prefers-color-scheme:dark)')
    function sync(){
      const dark=theme==='auto'?system.matches:theme==='dark'
      document.documentElement.classList.toggle('dark',dark)
      if(window.Native)void native('theme',{dark})
    }
    sync();system.addEventListener('change',sync)
    return ()=>system.removeEventListener('change',sync)
  },[theme])
  function logout(expired=false){
    interrupted.current=expired&&active?{id:active.profile.id,user:active.profile.user,route:location.hash}:null
    history.replaceState(null,'',location.pathname+location.search)
    if(!active?.demo)void native('logout')
    connect(undefined);setDemo(false);window.scrollTo(0,0)
  }
  useEffect(()=>{
    if(!active||active.demo)return
    const expire=()=>logout(true)
    window.addEventListener('pve-expired',expire)
    return ()=>window.removeEventListener('pve-expired',expire)
  },[active])
  return active?<Session {...active} logout={()=>logout()} theme={theme} onTheme={onTheme}/>:<Login connected={(profile,demo)=>{
    const previous=interrupted.current
    if(previous&&previous.id===profile.id&&previous.user===profile.user&&previous.route)history.replaceState(null,'',previous.route)
    interrupted.current=null
    setDemo(demo);connect({profile,demo});window.scrollTo(0,0)
  }}/>
}
document.documentElement.classList.toggle('solid',localStorage.getItem('solid')==='true')
createRoot(document.getElementById('root')!).render(<App/>)
