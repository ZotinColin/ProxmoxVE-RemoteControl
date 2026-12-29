import {createContext,useContext,useLayoutEffect,useRef,useState,type ReactNode} from 'react'
import {ArrowLeft,ArrowLeftRight,ChevronDown,GripVertical,Maximize,Maximize2,Minimize,Minus,PanelBottomClose,PanelBottomOpen,PictureInPicture2,Power,X} from 'lucide-react'
import {Button} from './ui'
import {label,usePreference} from './core'
import {useDisplay} from './console/preview'
import {windowPosition,windowSize} from './layout'
import {sessionName,type Viewer} from './consoleModel'
import type {ConsolePage,Session} from './console/sessions'

type Actions={start:(page:ConsolePage,mode:Viewer)=>void,swap:()=>void,choose:(key:number,mode:Viewer)=>void}
type Frame={
  header:(subtitle:string,brief:string,menu:()=>void,power?:()=>void)=>ReactNode,
  mini:boolean,full:boolean,floating:boolean,landscape:boolean,rotate:(enabled:boolean)=>void
  auto:boolean,follow:(enabled:boolean)=>void
  session:Session,peer?:Session,active:boolean
}&Actions&ReturnType<typeof useDisplay>
const FrameContext=createContext<Frame|null>(null)
export const useFrame=()=>useContext(FrameContext)!

function visiblePage(){
  const main=document.querySelector('.app>main:not([hidden])')
  if(!main)return
  const {left,top,right,bottom}=main.getBoundingClientRect()
  const style=getComputedStyle(main)
  return {left,right,top:top+parseFloat(style.getPropertyValue('--under-top')),
    bottom:bottom-parseFloat(style.getPropertyValue('--under-bottom'))}
}

type WindowProps=Actions&{children:(item:Session)=>ReactNode,floating:boolean,setFloat:(v:boolean)=>void,close:()=>void,sessions:Session[]}
export function Floating({children,floating,setFloat,close,sessions,start:open,swap,choose}:WindowProps){
  const front=sessions.at(-1)!,peer=sessions.at(-2)
  const name=label(front.page.resource)
  const box=useRef<HTMLDivElement>(null)
  const [mini,shrink]=useState(false),[full,expand]=useState(false),[landscape,rotate]=useState(false)
  const [auto,follow]=usePreference('console.autoResize',true)
  const [tucked,tuck]=useState(false)
  const display=useDisplay(box,full,landscape,floating,mini)
  const [pos,move]=useState({x:12,y:84})
  const start=useRef({x:0,y:0})
  function place(next?:typeof pos){
    const el=box.current!
    const content=visiblePage()
    const size={width:el.offsetWidth,height:el.offsetHeight}
    const screen={width:innerWidth,height:innerHeight}
    move(old=>{
      const p=windowPosition(next??old,size,screen,content)
      return p.x===old.x&&p.y===old.y?old:p
    })
  }
  useLayoutEffect(()=>{
    if(!floating)shrink(false)
    else {expand(false);rotate(false)}
  },[floating])
  useLayoutEffect(()=>{
    const el=box.current!
    el.style.width='';el.style.height=''
    if(!floating)return
    let frame=0
    function adjust(){
      const canvas=el.querySelector('.console:not([hidden]) .vnc-surface canvas')
      if(canvas instanceof HTMLCanvasElement&&auto&&!mini&&canvas.width&&canvas.height){
        const screen=canvas.closest<HTMLElement>('.screen')!
        const chrome=el.offsetHeight-screen.offsetHeight
        const content=visiblePage()
        const size=windowSize(canvas,chrome,{width:innerWidth,height:innerHeight},content&&content.bottom-content.top)
        el.style.width=size.width+'px'
        el.style.height=size.height+'px'
      }
      place()
    }
    function schedule(){cancelAnimationFrame(frame);frame=requestAnimationFrame(adjust)}
    const changes=new MutationObserver(schedule)
    if(auto&&!mini)changes.observe(el,{subtree:true,attributes:true,attributeFilter:['width','height']})
    const sizes=new ResizeObserver(schedule)
    sizes.observe(el)
    document.querySelectorAll('.app>main,.app>.app-bar').forEach(node=>sizes.observe(node))
    el.querySelectorAll('.remote-controls').forEach(node=>sizes.observe(node))
    window.addEventListener('resize',schedule);adjust()
    return ()=>{cancelAnimationFrame(frame);sizes.disconnect();changes.disconnect();window.removeEventListener('resize',schedule)}
  },[floating,auto,mini,front.key,front.mode])
  function header(subtitle:string,brief:string,menu:()=>void,power?:()=>void){
    if(full)return <div className="full-tools">
      <Button icon={tucked?PanelBottomOpen:PanelBottomClose} aria-label={tucked?'展开会话工具':'隐藏会话工具'} onClick={()=>tuck(!tucked)}/>
      <Button icon={Minimize} aria-label="退出全屏" data-exit-full onClick={()=>expand(false)}/>
    </div>
    return <header className="remote-bar">
      {!floating&&<Button icon={ArrowLeft} variant="plain" aria-label="断开并返回" onClick={close}/>}
      {floating&&<button type="button" className="drag-handle" aria-label="移动浮窗" onPointerDown={e=>{
        start.current={x:e.clientX-pos.x,y:e.clientY-pos.y}
        e.currentTarget.setPointerCapture(e.pointerId)
      }} onPointerMove={e=>{
        if(!e.currentTarget.hasPointerCapture(e.pointerId))return
        place({x:e.clientX-start.current.x,y:e.clientY-start.current.y})
      }} onKeyDown={e=>{
        if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return
        e.preventDefault()
        place({x:pos.x+(e.key==='ArrowLeft'?-24:e.key==='ArrowRight'?24:0),y:pos.y+(e.key==='ArrowUp'?-24:e.key==='ArrowDown'?24:0)})
      }}><GripVertical size={20}/></button>}
      {mini?<strong>{name}</strong>:<button className="session-title" aria-label={'连接方式 · '+name+' · '+subtitle} onClick={menu}>
        <span><b>{name}</b><small className="session-detail">{subtitle}</small><small className="session-brief">{brief}</small></span><ChevronDown size={16}/>
      </button>}
      {floating?<>
        <Button icon={mini?Maximize2:Minus} aria-label={mini?'展开':'收起'} variant="plain" onClick={()=>shrink(!mini)}/>
        <Button icon={Maximize} aria-label="返回全屏会话" variant="plain" onClick={()=>{shrink(false);setFloat(false)}}/>
        <Button icon={X} aria-label="断开并返回" variant="plain" onClick={close}/>
      </>:<>
        {peer?<Button variant="soft" icon={ArrowLeftRight} aria-label={'切换到 '+sessionName(peer)} onClick={swap}/>:
          power&&<Button variant="plain" icon={Power} aria-label="电源" onClick={power}/>}
        <Button icon={Maximize} variant="plain" aria-label="全屏" onClick={()=>{tuck(!!box.current?.querySelector('.console:not([hidden]) .vnc-screen:not([hidden])'));expand(true)}}/>
        <Button icon={PictureInPicture2} variant="plain" aria-label="悬浮窗口" onClick={()=>setFloat(true)}/>
      </>}
    </header>
  }
  return <div ref={box} inert={display.preview} data-auto-size={auto} className={'viewer-window'+(floating?' floating':'')+(mini?' mini':'')+(full?' immersive':'')+(full&&tucked?' tucked':'')+(display.preview?' watching':'')} role="region" aria-label={'控制台 · '+name} style={floating?{left:pos.x,top:pos.y}:undefined}>
    {sessions.map(session=>{
      const active=session===front
      return <FrameContext.Provider key={session.key} value={{
        ...display,preview:active&&display.preview,auto,follow,
        header:active&&!display.preview?header:()=>null,mini:mini||!active||display.preview,full,floating,landscape,rotate,
        active,session,peer:active?peer:front,start:open,swap,choose
      }}>{children(session)}</FrameContext.Provider>
    })}
  </div>
}
