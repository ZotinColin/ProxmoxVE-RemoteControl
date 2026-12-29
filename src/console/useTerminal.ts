import {useEffect,useRef,useState,type RefObject} from 'react'
import type {Terminal} from '@xterm/xterm'
import {api,terminalFrame,useApp} from '../core'
import {useFrame} from '../Floating'
import type {monospace,SerialPort} from '../consoleModel'
import {Channel} from './channel'
import {binaryInput,TerminalHandshake,transcript} from './terminal'
import {terminalTouch} from './termTouch'

export const palettes={
  dark:{name:'炭黑',colors:{background:'#101419',foreground:'#ecf1f7',cursor:'#ffa16a',green:'#72dba4',blue:'#8dbcff',cyan:'#79dae4'}},
  navy:{name:'深蓝',colors:{background:'#112039',foreground:'#eef4ff',cursor:'#99e3ff',green:'#7fe6bf',blue:'#95bfff',cyan:'#75e7ff'}},
  light:{name:'浅色',colors:{background:'#f6f8fb',foreground:'#172130',cursor:'#af3a07',black:'#1e2730',green:'#146537',blue:'#1859af',red:'#bf2020',yellow:'#956000',cyan:'#04696e'}}
}
export type TerminalProps={
  base:string,node:boolean,cmd?:string,opts?:string,serial?:SerialPort,reconnect:()=>void,locate:()=>void,finding:boolean
  previous:string,remember:(text:string)=>void
}
type Options={
  font:typeof monospace,palette:keyof typeof palettes,wide:boolean,blink:boolean,swipe:boolean,
  resize:(n:number)=>void,paste:(s:string)=>void,read:()=>void,keyboard:()=>void
}
export function useTerminal(props:TerminalProps,target:RefObject<HTMLDivElement|null>,options:Options){
  const {base,cmd,opts,serial,locate,node}=props
  const {demo,profile}=useApp()
  const {mini,floating}=useFrame()
  const {font,palette,blink,wide}=options
  const term=useRef<Terminal|null>(null)
  const callbacks=useRef(options)
  callbacks.current=options
  const fit=useRef(()=>{})
  const [error,fail]=useState(''),[ready,online]=useState(false),[started,start]=useState(false)
  const [size,measure]=useState(''),[returning,scrolled]=useState(false)
  const [preview,scale]=useState(0),[feedback,report]=useState('离线练习 · 输入 help')
  useEffect(()=>{
    const t=term.current
    if(!t)return
    if(mini)t.blur()
    t.options={...font,cursorBlink:blink&&!mini,theme:palettes[palette].colors,disableStdin:!ready||mini}
    fit.current()
  },[font,palette,wide,blink,mini,ready])
  useEffect(()=>{
    if(ready&&!mini&&!floating&&!document.querySelector('dialog[open]'))term.current?.focus()
  },[ready,mini,floating])
  useEffect(()=>{
    const screen=target.current!
    const socket=new Channel()
    let disposed=false,connected=false,failed=false,ping=0,timeout=0,cleanup=()=>{}
    function lost(message:string,checkMigration=false){
      if(disposed||failed)return
      failed=true;clearInterval(ping);clearTimeout(timeout)
      online(false);fail(message)
      if(term.current){term.current.options.disableStdin=true;term.current.blur()}
      socket.close()
      if(connected&&!node&&checkMigration&&!demo){
        const buffer=term.current?.buffer.active
        if(buffer)props.remember(transcript(buffer,Math.max(0,buffer.length-400)))
        locate()
      }
    }
    async function connect(){
      const [{Terminal},{FitAddon}]=await Promise.all([import('@xterm/xterm'),import('@xterm/addon-fit')])
      if(disposed)return
      const proxy=demo?{user:'demo',ticket:'offline'}:await api(base+'/termproxy','POST',{cmd,'cmd-opts':opts,serial})
      if(disposed)return
      const t=term.current=new Terminal({...font,cursorBlink:blink,theme:palettes[palette].colors,scrollback:3000,
        cursorInactiveStyle:'outline',allowTransparency:false,minimumContrastRatio:4.5,scrollOnUserInput:true})
      const addon=new FitAddon()
      t.loadAddon(addon);t.open(screen)
      if(t.textarea){
        t.textarea.inputMode='none'
        t.textarea.autocomplete='off'
        t.textarea.setAttribute('aria-label','终端物理键盘')
      }
      function notify(){
        measure(t.cols+' × '+t.rows)
        if(connected&&!failed)socket.send('1:'+t.cols+':'+t.rows+':')
      }
      let frame=0,scrollFrame=0
      function resize(){
        if(disposed||!screen.clientHeight||!screen.clientWidth||screen.closest('.mini,.watching,.console[hidden]'))return
        const dims=addon.proposeDimensions()
        if(!dims||dims.cols<2||dims.rows<1)return
        const targetCols=callbacks.current.wide?Math.max(dims.cols,80):dims.cols
        if(t.cols!==targetCols||t.rows!==dims.rows)t.resize(targetCols,dims.rows)
        const width=screen.querySelector<HTMLElement>('.xterm-screen')?.offsetWidth
        if(t.element)t.element.style.width=width&&targetCols>dims.cols?width+16+'px':'100%'
      }
      fit.current=()=>{
        cancelAnimationFrame(frame)
        frame=requestAnimationFrame(resize)
      }
      const observer=new ResizeObserver(fit.current)
      observer.observe(screen)
      t.onResize(notify)
      t.onScroll(()=>{
        const b=t.buffer.active
        scrolled(b.viewportY<b.baseY)
      })
      function follow(){
        scrollFrame=0
        const b=t.buffer.active
        if(!callbacks.current.wide||b.viewportY<b.baseY)return
        const width=screen.querySelector<HTMLElement>('.xterm-screen')?.offsetWidth||0
        const x=b.cursorX*width/t.cols
        if(x>screen.scrollLeft+screen.clientWidth-24||x<screen.scrollLeft)screen.scrollLeft=Math.max(0,x-screen.clientWidth*.7)
      }
      t.onCursorMove(()=>{
        if(callbacks.current.wide&&!scrollFrame)scrollFrame=requestAnimationFrame(follow)
      })
      t.onData(s=>{if(connected&&!failed&&s)socket.send(terminalFrame(s))})
      t.onBinary(s=>{if(connected&&!failed&&s)socket.send(binaryInput(s))})
      const pasted=(e:ClipboardEvent)=>{
        e.preventDefault();e.stopPropagation()
        if(connected&&!failed)callbacks.current.paste(e.clipboardData?.getData('text/plain')||'')
      }
      screen.addEventListener('paste',pasted,true)
      const detach=terminalTouch(screen,t,{
        swipe:()=>connected&&!failed&&callbacks.current.swipe,
        keyboard:()=>{if(connected&&!failed)callbacks.current.keyboard()},
        read:()=>callbacks.current.read(),resize:size=>callbacks.current.resize(size),preview:scale
      })
      cleanup=()=>{
        observer.disconnect();detach()
        cancelAnimationFrame(frame);cancelAnimationFrame(scrollFrame)
        screen.removeEventListener('paste',pasted,true)
        t.dispose();term.current=null
      }
      const auth=new TerminalHandshake()
      socket.onopen=()=>socket.send((proxy.user||profile.user)+':'+proxy.ticket+'\n')
      socket.onmessage=e=>{
        if(disposed||failed)return
        const bytes=new Uint8Array(e.data)
        if(!connected){
          let first:Uint8Array|undefined
          try{first=auth.receive(bytes)}catch(e){lost((e as Error).message);return}
          if(!first)return
          clearTimeout(timeout)
          resize()
          connected=true;online(true);start(true);notify()
          if(!demo)ping=window.setInterval(()=>socket.send('2'),30000)
          if(first.length)t.write(first)
        }else t.write(bytes)
      }
      socket.onerror=e=>lost(e.message,true)
      socket.onclose=e=>lost(e.code===1000?'终端已退出':'连接已关闭 · '+e.code,e.code!==1000)
      if(demo){
        const {practiceShell}=await import('./practiceShell')
        if(!disposed)practiceShell(socket,report)
      }else{
        timeout=window.setTimeout(()=>lost('终端握手超时，请检查网络后重试'),30000)
        await socket.connect(base+'/vncwebsocket',{port:proxy.port,vncticket:proxy.ticket})
      }
    }
    connect().catch(e=>lost(e.message))
    return ()=>{
      disposed=true;clearInterval(ping);clearTimeout(timeout)
      cleanup();socket.close();screen.replaceChildren()
    }
  },[base,node,cmd,opts,serial,demo])
  return {term,error,ready,started,size,returning,preview,feedback}
}
