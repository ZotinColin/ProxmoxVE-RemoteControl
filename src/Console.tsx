import {useEffect, useRef, useState} from 'react'
import {Keyboard, Send} from 'lucide-react'
import {api, native, resourcePath, terminalFrame, useApp, type Params, type Resource} from './core'
import {Button, State} from './ui'
import type RFB from '@novnc/novnc'
import '@xterm/xterm/css/xterm.css'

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
      this.onclose({code:1000,reason:data})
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
export default function Console({resource:r}:{resource:Resource}){
  const {demo}=useApp()
  const container=useRef<HTMLDivElement>(null)
  const [error,fail]=useState(''),[ready,online]=useState(false),[attempt,retry]=useState(0)
  const [value,type]=useState(''),[zoom,scale]=useState(false)
  const keyboard=useRef<HTMLInputElement>(null)
  const send=useRef<(key:string,literal?:boolean)=>void>(()=>{})
  const vnc=useRef<RFB|null>(null)
  const vm=r.type==='qemu'
  useEffect(()=>{
    if(demo)return
    const target=container.current!,socket=new Channel(),base=resourcePath(r)
    let closed=false, timer:number, cleanup=()=>{}
    function lost(message='连接已断开'){
      if(!closed){online(false);fail(prev=>prev||message);clearInterval(timer);socket.close()}
    }
    async function start(){
      fail('');online(false);scale(false)
      if(vm){
        const {default:Client}=await import('@novnc/novnc')
        if(closed)return
        const proxy=await api(base+'/vncproxy','POST',{websocket:1})
        if(closed)return
        const client=new Client(target,socket,{credentials:{password:proxy.password||proxy.ticket,username:proxy.user}})
        vnc.current=client
        client.scaleViewport=true;client.resizeSession=false;client.background='#121416'
        client.addEventListener('connect',()=>online(true))
        client.addEventListener('disconnect',()=>lost())
        client.addEventListener('credentialsrequired',()=>lost('控制台凭据已失效'))
        client.addEventListener('securityfailure',()=>lost('控制台认证失败'))
        send.current=(key,literal)=>{
          if(!literal&&key==='Ctrl Alt Del')client.sendCtrlAltDel()
          else if(!literal&&keys[key])client.sendKey(keys[key][0])
          else for(const c of key){
            const cp=c.codePointAt(0)!
            client.sendKey(cp>255?0x01000000+cp:cp)
          }
        }
        cleanup=()=>{client.disconnect();vnc.current=null}
        await socket.connect(base+'/vncwebsocket',{port:proxy.port,vncticket:proxy.ticket})
      } else {
        const [{Terminal},{FitAddon}]=await Promise.all([import('@xterm/xterm'),import('@xterm/addon-fit')])
        if(closed)return
        const proxy=await api(base+'/termproxy','POST')
        if(closed)return
        const term=new Terminal({fontSize:13,scrollback:1500,cursorBlink:true,theme:{background:'#121416'}})
        const fit=new FitAddon()
        term.loadAddon(fit);term.open(target);fit.fit()
        let connected=false
        const resize=()=>socket.send('1:'+term.cols+':'+term.rows+':')
        const observer=new ResizeObserver(()=>{if(!closed)fit.fit()})
        observer.observe(target)
        term.onResize(()=>{if(connected)resize()})
        term.onData(s=>{if(connected)socket.send(terminalFrame(s))})
        socket.onopen=()=>socket.send(proxy.user+':'+proxy.ticket+'\n')
        socket.onmessage=e=>{
          const bytes=new Uint8Array(e.data)
          if(!connected){
            if(bytes[0]!==79||bytes[1]!==75){lost('终端认证失败');return}
            connected=true;online(true);resize()
            timer=window.setInterval(()=>socket.send('2'),30000)
            term.write(bytes.slice(2))
          }else term.write(bytes)
        }
        socket.onerror=e=>lost(e.message)
        socket.onclose=()=>lost()
        send.current=key=>{socket.send(terminalFrame(keys[key]?.[1]??(key==='Ctrl C'?'\x03':key)));term.focus()}
        cleanup=()=>{observer.disconnect();term.dispose()}
        await socket.connect(base+'/vncwebsocket',{port:proxy.port,vncticket:proxy.ticket})
      }
    }
    start().catch(e=>lost(e.message))
    return ()=>{closed=true;clearInterval(timer);cleanup();socket.close();target.replaceChildren()}
  },[attempt,demo,r,vm])
  if(demo)return <div className="state">演示集群未连接真实控制台</div>
  return <div className="console">
    {!ready&&<State error={error} loading={!error} retry={()=>retry(n=>n+1)}/>}
    <div ref={container} className="screen"/>
    {ready&&<>
      <div className="tools">
        {vm&&<button onClick={()=>{
          const c=vnc.current!;c.scaleViewport=zoom;c.clipViewport=!zoom;c.dragViewport=!zoom;scale(!zoom)
        }}>{zoom?'适应屏幕':'原始大小'}</button>}
        {Object.keys(keys).concat(vm?'Ctrl Alt Del':'Ctrl C').map(k=><button key={k} onClick={()=>send.current(k)}>{k}</button>)}
      </div>
      {vm&&<form className="search-line" onSubmit={e=>{e.preventDefault();if(value)send.current(value,true);type('');keyboard.current?.focus()}}>
        <div><Keyboard size={20}/><input ref={keyboard} type="password" autoComplete="off" aria-label="输入按键" placeholder="发送按键" value={value} onChange={e=>type(e.target.value)}/></div>
        <Button type="submit" icon={Send} aria-label="发送按键"/>
      </form>}
    </>}
  </div>
}
