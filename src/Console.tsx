import {useEffect,useRef,useState} from 'react'
import {ChevronDown,MoreHorizontal,RefreshCw,Send} from 'lucide-react'
import {api,isGuest,native,resourcePath,terminalFrame,useApp,usePreference,useQuery,type Resource} from './core'
import {Button,Field,Group,Row,Sheet,State,Tabs} from './ui'
import {chooseViewer,monospace,viewerFile,type Viewer} from './consoleModel'
import {Channel} from './console/channel'
import {Desktop} from './console/Desktop'
import {useFrame} from './Floating'
import type {Terminal} from '@xterm/xterm'
import '@xterm/xterm/css/xterm.css'
import './console.css'

const keys:Record<string,[number,string]>={Esc:[0xff1b,'\x1b'],Tab:[0xff09,'\t'],'↑':[0xff52,'\x1b[A'],'↓':[0xff54,'\x1b[B'],'←':[0xff51,'\x1b[D'],'→':[0xff53,'\x1b[C'],'退格':[0xff08,'\b'],'回车':[0xff0d,'\r']}

const names:Record<Viewer,string>={html5:'noVNC',xtermjs:'终端',vv:'SPICE',monitor:'Monitor'}
type Props={resource:Resource,cmd?:'ceph_install'|'upgrade',opts?:string}
export default function Console({resource,cmd,opts}:Props){
  const {permissions:{can},demo,resources,profile,run,refresh}=useApp()
  const guest=isGuest(resource),vm=resource.type==='qemu'
  const live=resources.find(x=>x.id===resource.id)??resource
  const [host,locate]=useState(live.node)
  const r:Resource={...resource,node:host}
  const base=resourcePath(r)
  const [mode,switchTo]=useState<Viewer>(),[panel,show]=useState('')
  const {header,floating}=useFrame()
  const [attempt,retry]=useState(0),[finding,seek]=useState(false)
  const current=useQuery(guest?base+'/status/current':'',undefined,10000)
  const config=useQuery(r.type==='lxc'?base+'/config':'')
  const defaults=useQuery('/cluster/options')
  const status=current.data??live
  const serial=!vm||!!status.serial,spice=!vm||!!status.spice
  const isRunning=!guest||status.status==='running'||status.status==='paused'
  const cap=guest?'/vms/'+r.vmid:base
  const allowed=can(cap,guest?'VM.Console':'Sys.Console')
  const canPower=guest&&can(cap,'VM.PowerMgmt')
  const options:Viewer[]=allowed?['html5']: []
  if(allowed&&serial)options.push('xtermjs')
  if(allowed&&spice&&!cmd)options.push('vv')
  if(vm&&(can(cap,'Sys.Audit')||can(cap,'Sys.Modify'))&&!r.template)options.push('monitor')
  const candidate=mode??(cmd?'xtermjs':chooseViewer(defaults.data?.console,vm,serial,spice))
  const viewer=options.includes(candidate)?candidate:options[0]
  const loaded=(!guest||current.updated>0||!!current.error)&&(defaults.updated>0||!!defaults.error)
  const appContainer=config.data?.entrypoint&&config.data.entrypoint!=='/sbin/init'&&config.data.cmode==='console'
  const reconnect=()=>{retry(n=>n+1);current.reload()}
  useEffect(()=>{
    if(live.node!==host){locate(live.node);seek(false)}
  },[live.node])
  useEffect(()=>{
    if(!finding||!guest||demo)return
    let cancelled=false,interval=0,checks=0
    async function find(){
      const items=await api<Resource[]>('/cluster/resources','GET',{type:'vm'}).catch(()=>[])
      if(cancelled)return
      const found=items.find(item=>item.id===r.id)
      if(found&&found.status==='running'&&found.lock!=='migrate'&&(found.node!==host||!vm||checks>0)){
        locate(found.node);refresh();seek(false);reconnect();return
      }
      if(++checks>=10){seek(false);return}
      interval=window.setTimeout(find,2200)
    }
    void find()
    return ()=>{cancelled=true;clearTimeout(interval)}
  },[finding,guest,host,demo,r.id])
  function power(key:string,text:string){
    show('')
    void run({title:text+' · '+r.vmid,path:base+'/status/'+key,stay:true,danger:key!=='start'&&key!=='resume',
      detail:host+' · '+(r.name||r.vmid)+(['reset','stop'].includes(key)?'\n未保存的数据会丢失。':''),
      after:()=>{current.reload();if(['start','reset','resume'].includes(key))seek(true)}})
  }
  const commands=!isRunning?{start:'启动'}:{shutdown:'关机',stop:'强制停止',...(vm?{reset:'强制重置',...(['paused','suspended'].includes(status.qmpstatus)?{resume:'恢复'}:{suspend:'暂停'})}:{})}
  const [result,error]=useState(''),[saving,save]=useState(false)
  async function exportSpice(){
    save(true);error('')
    try{
      const data=await api(base+(guest?'/spiceproxy':'/spiceshell'),'POST',{proxy:new URL(profile.url).hostname})
      await native('saveText',{filename:'pve-spice.vv',mime:'application/x-virt-viewer',text:viewerFile(data)})
      error('连接文件已保存，请立即用兼容的 SPICE 客户端打开。')
    }catch(e){error((e as Error).message)}finally{save(false)}
  }
  const close=()=>show('')
  const modeLabel=viewer==='xtermjs'&&vm?'串口':names[viewer]||'控制台'
  return <>
    {header((demo?'演示 · ':'')+modeLabel+(finding?' · 重新定位…':guest?' · '+host:''),()=>show('viewer'),canPower?()=>show('power'):undefined)}
    <div className="console">
    {panel==='viewer'&&<Sheet title="连接方式" onClose={close}><Group>
      {options.map(m=><Row key={m} title={names[m]} sub={{html5:'图形控制台',xtermjs:vm?'串口终端':'文本终端',vv:'导出 virt-viewer 连接文件',monitor:'QEMU 命令行'}[m]}
        end={m===viewer?'当前':null} onClick={()=>{close();switchTo(m);error('')}}/>)}
    </Group>{canPower&&floating&&<Row title="电源" onClick={()=>show('power')}/>}</Sheet>}
    {panel==='power'&&<Sheet title={'实例 '+r.vmid} onClose={close}><Group>
      {Object.entries(commands).map(([key,text])=><Row key={key} title={text} danger={key==='reset'||key==='stop'} onClick={()=>power(key,text)}/>)}
    </Group></Sheet>}
    {appContainer&&<small>应用容器使用自定义入口，控制台可能不提供登录提示。</small>}
    {!loaded?<State loading/>:!viewer?<State error="当前账户没有控制台权限"/>:
      !isRunning?<div className="state">{finding?'正在等待实例启动':'实例未运行'}{canPower&&!finding&&<Button onClick={()=>power('start','启动')}>启动并连接</Button>}</div>:
      viewer==='vv'?<div className="panel pad stack"><strong>SPICE · {host}</strong>
        <p>文件中包含短期访问凭据，请勿分享，用后删除。</p>
        <Button disabled={demo||saving} onClick={exportSpice}>{saving?'正在导出…':'保存 .vv 文件'}</Button>{result&&<small role="status">{result}</small>}</div>:
      viewer==='monitor'?<Monitor key={base} base={base}/>:
      viewer==='html5'?<Desktop key={base+attempt} base={base} node={!guest}
        clipboard={demo||!vm||status.clipboard==='vnc'} cmd={cmd} opts={opts} reconnect={reconnect}
        locate={()=>{if(guest&&!finding)seek(true)}} finding={finding}/>:demo?<div className="state">演示集群未连接真实控制台</div>:
      <Remote key={base+viewer+attempt} base={base} node={!guest}
        cmd={cmd} opts={opts} reconnect={reconnect}
        locate={()=>{if(guest&&!finding)seek(true)}} finding={finding}/>}
  </div></>
}

function Monitor({base}:{base:string}){
  const {demo,permissions:{can}}=useApp()
  const [lines,append]=useState<string[]>([]),[text,edit]=useState(''),[busy,start]=useState(false)
  const [history,remember]=useState<string[]>([])
  const output=useRef<HTMLPreElement>(null)
  const path='/vms/'+base.split('/').at(-1)
  const permitted=can(path,'Sys.Modify')||can(path,'Sys.Audit')&&/^(?:help|info|\?)(?:\s|$)/.test(text.trim())
  useEffect(()=>{if(output.current)output.current.scrollTop=output.current.scrollHeight},[lines])
  async function submit(){
    const command=text.trim()
    if(busy||!command||demo||!permitted)return
    start(true);edit('');remember(items=>[command,...items.filter(q=>q!==command)].slice(0,32))
    append(v=>[...v,'(qemu) '+command])
    try{const body=await api(base+'/monitor','POST',{command});append(v=>[...v,String(body)].slice(-100))}
    catch(e){append(v=>[...v,(e as Error).message])}finally{start(false)}
  }
  return <>
    <pre ref={output} className="log remote-output">{lines.join('\n')||'QEMU Monitor'}</pre>
    {!!history.length&&<div className="tools">{history.map(cmd=><button key={cmd} onClick={()=>edit(cmd)}>{cmd}</button>)}</div>}
    {!permitted&&<small>仅允许查询，输入 info 或 help</small>}
    <form className="actions" onSubmit={e=>{e.preventDefault();void submit()}}>
      <input placeholder="输入 QEMU 命令" aria-label="QEMU 命令" value={text} autoCapitalize="off" onChange={e=>edit(e.target.value)}/>
      <Button type="submit" icon={Send} disabled={busy||demo||!permitted||!text.trim()} aria-label="执行命令"/>
    </form>
  </>
}

type RemoteProps={
  base:string,node:boolean,cmd?:string,opts?:string,
  reconnect:()=>void,locate:()=>void,finding:boolean
}
function Remote({base,node,cmd,opts,reconnect,locate,finding}:RemoteProps){
  const container=useRef<HTMLDivElement>(null),term=useRef<Terminal|null>(null)
  const [error,fail]=useState(''),[ready,online]=useState(false),[panel,show]=useState('')
  const [font,style]=usePreference('console.font',monospace)
  const [compact,hide]=useState(false),[top,move]=usePreference('console.top',false)
  const send=useRef<(key:string,literal?:boolean)=>void>(()=>{})
  useEffect(()=>{if(term.current)term.current.options={...font}},[font,ready])
  useEffect(()=>{
    const target=container.current!,socket=new Channel()
    let closed=false,connected=false,lostOnce=false,timer=0,cleanup=()=>{}
    function lost(message=''){
      if(closed||lostOnce)return
      lostOnce=true;online(false);fail(message||(connected?'会话已关闭':'控制台连接失败'))
      clearInterval(timer);socket.close()
      if(connected&&!node)locate()
    }
    async function start(){
        const [{Terminal},{FitAddon}]=await Promise.all([import('@xterm/xterm'),import('@xterm/addon-fit')])
        if(closed)return
        const proxy=await api(base+'/termproxy','POST',{cmd,'cmd-opts':opts})
        if(closed)return
        const t=new Terminal({...font,scrollback:2500,cursorBlink:true,theme:{background:'#121416'}})
        term.current=t
        const fit=new FitAddon()
        t.loadAddon(fit);t.open(target);fit.fit()
        const resize=()=>socket.send('1:'+t.cols+':'+t.rows+':')
        const observer=new ResizeObserver(()=>{if(!closed)fit.fit()})
        observer.observe(target)
        t.onResize(()=>{if(connected)resize()})
        t.onData(s=>{if(connected)socket.send(terminalFrame(s))})
        socket.onopen=()=>socket.send(proxy.user+':'+proxy.ticket+'\n')
        socket.onmessage=e=>{
          const bytes=new Uint8Array(e.data)
          if(!connected){
            if(bytes[0]!==79||bytes[1]!==75){lost('终端认证失败');return}
            connected=true;online(true);resize();t.focus()
            timer=window.setInterval(()=>socket.send('2'),30000)
            t.write(bytes.slice(2))
          }else t.write(bytes)
        }
        socket.onerror=e=>lost(e.message)
        socket.onclose=e=>lost('终端已关闭 · '+e.code+' '+e.reason)
        send.current=key=>{socket.send(terminalFrame(keys[key]?.[1]??(key==='Ctrl C'?'\x03':key)));t.focus()}
        cleanup=()=>{observer.disconnect();t.dispose();term.current=null}
        await socket.connect(base+'/vncwebsocket',{port:proxy.port,vncticket:proxy.ticket})
    }
    start().catch(e=>lost(e.message))
    return ()=>{closed=true;clearInterval(timer);cleanup();socket.close();target.replaceChildren()}
  },[base,node,cmd,opts])
  return <>
    {!ready&&<State error={finding?'':error} loading={!error||finding} retry={reconnect}/>}
    <div ref={container} className="screen"/>
    {ready&&<div className={'remote-controls'+(top?' raised':'')}>
      {!compact&&<div className="tools">
        {Object.keys(keys).concat('Ctrl C').map(k=><button key={k} onClick={()=>send.current(k)}>{k}</button>)}
      </div>}
      <div className="remote-bar">
        <Button variant="plain" icon={ChevronDown} aria-label={compact?'展开按键':'收起按键'} onClick={()=>hide(!compact)}/>
        <small>{term.current?.cols+' × '+term.current?.rows}</small>
        <Button variant="plain" icon={MoreHorizontal} aria-label="会话设置" onClick={()=>show('settings')}/>
      </div>
    </div>}
    {panel==='settings'&&<Sheet title="会话设置" onClose={()=>show('')}>
      <div className="stack">
          <Field label="终端字体"><input value={font.fontFamily} onChange={e=>style({...font,fontFamily:e.target.value})}/></Field>
          {([['fontSize','字号',10,28,1],['lineHeight','行高',1,2,0.1],['letterSpacing','字距',0,5,1]] as const).map(([k,text,min,max,step])=>
            <Field key={k} label={text+' · '+font[k]}><input type="range" min={min} max={max} step={step} value={font[k]} onChange={e=>style({...font,[k]:+e.target.value})}/></Field>)}
        <label className="actions"><input type="checkbox" checked={top} onChange={e=>move(e.target.checked)}/>按键栏置顶</label>
        <div className="actions"><Button onClick={()=>{style(monospace);move(false)}}>恢复默认</Button>
          <Button icon={RefreshCw} onClick={reconnect}>重新连接</Button></div>
      </div>
    </Sheet>}
  </>
}
