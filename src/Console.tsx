import {useEffect,useRef,useState} from 'react'
import {ChevronDown,Clipboard,Maximize,Minimize,MoreHorizontal,Power,RefreshCw,Send} from 'lucide-react'
import {api,enc,isGuest,native,resourcePath,terminalFrame,useApp,usePreference,useQuery,type Resource,type Params} from './core'
import {Button,Field,Group,Row,Sheet,State,Tabs} from './ui'
import {chooseViewer,modes,modifiers,monospace,viewerFile,type Viewer} from './consoleModel'
import type RFB from '@novnc/novnc'
import type {Terminal} from '@xterm/xterm'
import '@xterm/xterm/css/xterm.css'
import './console.css'

let nextId=0
const sockets=new Map<number,Channel>()
window.nativeSocket=(id,event,data)=>sockets.get(id)?.receive(event,data)
class Channel {
  socket=++nextId
  readyState=0
  binaryType='arraybuffer'
  protocol='binary'
  onmessage=(_e:{data:ArrayBuffer})=>{}
  onerror=(_e:{message:string})=>{}
  onclose=(_e:{code:number,reason:string})=>{}
  onopen=()=>{}
  async connect(path:string,params:Params){
    sockets.set(this.socket,this)
    await native('wsOpen',{socket:this.socket,path,params})
  }
  receive(event:string,data:string){
    if(event==='open'){this.readyState=1;this.onopen()}
    if(event==='message')this.onmessage({data:Uint8Array.from(atob(data),c=>c.charCodeAt(0)).buffer})
    if(event==='error')this.onerror({message:data})
    if(event==='close'){
      this.readyState=3;sockets.delete(this.socket)
      const [code,...reason]=data.split('\n')
      this.onclose({code:Number(code)||1006,reason:reason.join(' ')})
    }
  }
  send(frame:Uint8Array|ArrayBuffer|string){
    if(this.readyState!==1)return
    const bytes=typeof frame==='string'?new TextEncoder().encode(frame):new Uint8Array(frame)
    let raw=''
    for(let i=0;i<bytes.length;i+=16384)raw+=String.fromCharCode(...bytes.subarray(i,i+16384))
    void native('wsSend',{socket:this.socket,data:btoa(raw)}).catch(e=>this.onerror(e))
  }
  close(){
    if(this.readyState>=2)return
    sockets.delete(this.socket);this.readyState=3
    void native('wsClose',{socket:this.socket}).catch(()=>{})
    queueMicrotask(()=>this.onclose({code:1000,reason:''}))
  }
}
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
  const [mode,switchTo]=useState<Viewer>(),[panel,show]=useState(''),[full,expand]=useState(false)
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
  return <div className={'console'+(full?' immersive':'')}>
    <div className="remote-bar">
      <Button variant="plain" onClick={()=>show('viewer')}>{viewer==='xtermjs'&&vm?'串口':names[viewer]||'控制台'} <ChevronDown size={16}/></Button>
      <small>{finding?'重新定位…':host}</small>
      {canPower&&<Button variant="plain" icon={Power} aria-label="电源" onClick={()=>show('power')}/>}
      <Button variant="plain" icon={full?Minimize:Maximize} aria-label={full?'退出全屏':'全屏'} onClick={()=>expand(!full)}/>
    </div>
    {panel==='viewer'&&<Sheet title="连接方式" onClose={close}><Group>
      {options.map(m=><Row key={m} title={names[m]} sub={{html5:'图形控制台',xtermjs:vm?'串口终端':'文本终端',vv:'导出 virt-viewer 连接文件',monitor:'QEMU 命令行'}[m]}
        end={m===viewer?'当前':null} onClick={()=>{close();switchTo(m);error('')}}/>)}
    </Group></Sheet>}
    {panel==='power'&&<Sheet title={'实例 '+r.vmid} onClose={close}><Group>
      {Object.entries(commands).map(([key,text])=><Row key={key} title={text} danger={key==='reset'||key==='stop'} onClick={()=>power(key,text)}/>)}
    </Group></Sheet>}
    {appContainer&&<small>应用容器使用自定义入口，控制台可能不提供登录提示。</small>}
    {!loaded?<State loading/>:!viewer?<State error="当前账户没有控制台权限"/>:
      !isRunning?<div className="state">{finding?'正在等待实例启动':'实例未运行'}{canPower&&!finding&&<Button onClick={()=>power('start','启动')}>启动并连接</Button>}</div>:
      viewer==='vv'?<div className="panel pad stack"><strong>SPICE · {host}</strong>
        <p>文件中包含短期访问凭据，请勿分享，用后删除。</p>
        <Button disabled={demo||saving} onClick={exportSpice}>{saving?'正在导出…':'保存 .vv 文件'}</Button>{result&&<small role="status">{result}</small>}</div>:
      viewer==='monitor'?<Monitor base={base}/>:demo?<div className="state">演示集群未连接真实控制台</div>:
      <Remote key={base+viewer+attempt} vnc={viewer==='html5'} base={base} node={!guest}
        clipboard={!vm||status.clipboard==='vnc'} cmd={cmd} opts={opts} reconnect={reconnect}
        locate={()=>{if(guest&&!finding)seek(true)}} finding={finding}/>}
  </div>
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
  base:string,vnc:boolean,node:boolean,clipboard:boolean,cmd?:string,opts?:string,
  reconnect:()=>void,locate:()=>void,finding:boolean
}
function Remote({base,vnc,node,clipboard,cmd,opts,reconnect,locate,finding}:RemoteProps){
  const container=useRef<HTMLDivElement>(null),rfb=useRef<RFB|null>(null),term=useRef<Terminal|null>(null)
  const [error,fail]=useState(''),[ready,online]=useState(false),[panel,show]=useState('')
  const [received,receive]=useState(''),[outgoing,edit]=useState(''),[locked,lock]=useState<string[]>([])
  const [zoom,setZoom]=usePreference<keyof typeof modes>('console.scale','fit')
  const [font,style]=usePreference('console.font',monospace)
  const [readonly,view]=useState(false),[cursor,point]=useState(false),[drag,pan]=useState(true)
  const [compact,hide]=useState(false),[top,move]=usePreference('console.top',false)
  const send=useRef<(key:string,literal?:boolean)=>void>(()=>{})
  const composing=useRef(false)
  function apply(){
    const client=rfb.current
    if(client){
      client.viewOnly=readonly
      client.scaleViewport=zoom==='fit'
      client.clipViewport=zoom==='clip'
      client.dragViewport=zoom==='clip'&&drag
      client.resizeSession=zoom==='remote'
    }
    if(term.current)term.current.options={...font}
  }
  useEffect(apply,[zoom,drag,readonly,font,ready])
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
      if(vnc){
        const {default:Client}=await import('@novnc/novnc')
        if(closed)return
        const proxy=await api(base+(node?'/vncshell':'/vncproxy'),'POST',{websocket:1,cmd,'cmd-opts':opts})
        if(closed)return
        const client=new Client(target,socket,{credentials:{password:proxy.password||proxy.ticket,username:proxy.user}})
        rfb.current=client
        client.background='#121416'
        apply()
        client.addEventListener('connect',()=>{if(!closed){connected=true;online(true)}})
        client.addEventListener('disconnect',()=>lost())
        client.addEventListener('credentialsrequired',()=>lost('控制台凭据已失效'))
        client.addEventListener('securityfailure',()=>lost('控制台认证失败'))
        client.addEventListener('clipboard',e=>receive((e as CustomEvent).detail.text))
        send.current=(key,literal)=>{
          if(!literal&&key==='Ctrl Alt Del')client.sendCtrlAltDel()
          else if(!literal&&keys[key])client.sendKey(keys[key][0])
          else for(const c of key){
            const cp=c.codePointAt(0)!
            client.sendKey(cp>255?0x01000000+cp:cp)
          }
        }
        cleanup=()=>{client.disconnect();rfb.current=null}
        await socket.connect(base+'/vncwebsocket',{port:proxy.port,vncticket:proxy.ticket})
      }else{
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
    }
    start().catch(e=>lost(e.message))
    return ()=>{closed=true;clearInterval(timer);cleanup();socket.close();target.replaceChildren()}
  },[base,vnc,node,cmd,opts])
  function toggle(key:string){
    const down=!locked.includes(key)
    rfb.current?.sendKey(...modifiers[key],down)
    lock(prev=>down?[...prev,key]:prev.filter(k=>k!==key))
  }
  function input(field:HTMLInputElement){
    if(composing.current||readonly)return
    if(field.value)send.current(field.value,true)
    field.value=''
  }
  return <>
    {!ready&&<State error={finding?'':error} loading={!error||finding} retry={reconnect}/>}
    <div ref={container} className={'screen'+(cursor?' local-pointer':'')}/>
    {ready&&<div className={'remote-controls'+(top?' raised':'')}>
      {!compact&&!readonly&&<div className="tools">
        {vnc&&Object.keys(modifiers).map(k=><button aria-pressed={locked.includes(k)} key={k} onClick={()=>toggle(k)}>{k}</button>)}
        {Object.keys(keys).concat(vnc?'Ctrl Alt Del':'Ctrl C').map(k=><button key={k} onClick={()=>send.current(k)}>{k}</button>)}
      </div>}
      <div className="remote-bar">
        <Button variant="plain" icon={ChevronDown} aria-label={compact?'展开按键':'收起按键'} onClick={()=>hide(!compact)}/>
        {vnc&&!readonly?<input type="password" autoComplete="off" aria-label="即时按键" placeholder="即时按键"
          onCompositionStart={()=>composing.current=true} onCompositionEnd={e=>{composing.current=false;input(e.currentTarget)}}
          onInput={e=>input(e.currentTarget)} onKeyDown={e=>{
            if(!composing.current&&['Backspace','Enter','Tab'].includes(e.key)){
              e.preventDefault();send.current(e.key==='Backspace'?'退格':e.key==='Enter'?'回车':'Tab')
            }
          }}/>:<small>{readonly?'只读模式':term.current?.cols+' × '+term.current?.rows}</small>}
        {vnc&&clipboard&&!readonly&&<Button icon={Clipboard} aria-label="剪贴板" onClick={()=>show('clipboard')}/>}
        <Button variant="plain" icon={MoreHorizontal} aria-label="会话设置" onClick={()=>show('settings')}/>
      </div>
    </div>}
    {panel==='clipboard'&&<Sheet title="剪贴板" onClose={()=>show('')}>
      <div className="stack">
        <Field label="远端文本"><textarea readOnly rows={3} value={received} placeholder="等待远端复制" onFocus={e=>e.currentTarget.select()}/></Field>
        <Field label="发送至远端"><textarea rows={4} value={outgoing} onChange={e=>edit(e.target.value)}/></Field>
        <Button variant="primary" disabled={!outgoing||readonly||!ready} onClick={()=>{rfb.current?.clipboardPasteFrom(outgoing);edit('');show('')}}>写入远端剪贴板</Button>
      </div>
    </Sheet>}
    {panel==='settings'&&<Sheet title="会话设置" onClose={()=>show('')}>
      <div className="stack">
        {vnc?<><Field label="显示方式"><Tabs value={zoom} items={Object.entries(modes).map(([value,label])=>({value,label}))} onChange={s=>setZoom(s as keyof typeof modes)}/></Field>
          {zoom==='clip'&&<label className="actions"><input type="checkbox" checked={drag} onChange={e=>pan(e.target.checked)}/>拖动查看画面</label>}
          <label className="actions"><input type="checkbox" checked={cursor} onChange={e=>point(e.target.checked)}/>显示本地指针</label>
          <label className="actions"><input type="checkbox" checked={readonly} onChange={e=>{locked.forEach(toggle);view(e.target.checked)}}/>仅查看，禁用键盘和指针输入</label>
        </>:<>
          <Field label="终端字体"><input value={font.fontFamily} onChange={e=>style({...font,fontFamily:e.target.value})}/></Field>
          {([['fontSize','字号',10,28,1],['lineHeight','行高',1,2,0.1],['letterSpacing','字距',0,5,1]] as const).map(([k,text,min,max,step])=>
            <Field key={k} label={text+' · '+font[k]}><input type="range" min={min} max={max} step={step} value={font[k]} onChange={e=>style({...font,[k]:+e.target.value})}/></Field>)}
        </>}
        <label className="actions"><input type="checkbox" checked={top} onChange={e=>move(e.target.checked)}/>按键栏置顶</label>
        <div className="actions"><Button onClick={()=>{if(vnc)setZoom('fit');else style(monospace);move(false)}}>恢复默认</Button>
          <Button icon={RefreshCw} onClick={reconnect}>重新连接</Button></div>
      </div>
    </Sheet>}
  </>
}
