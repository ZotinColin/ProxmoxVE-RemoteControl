import {createContext,useContext,useEffect,useRef,useState,type ReactNode} from 'react'
import {ArrowLeft,ArrowLeftRight,ChevronDown,GripVertical,Maximize,Maximize2,Minimize,Minimize2,PanelBottomClose,PanelBottomOpen,PictureInPicture2,Power,Scaling} from 'lucide-react'
import {Button} from './ui'
import {label,usePreference} from './core'
import {useDisplay} from './console/preview'
import {sessionName,type Viewer} from './consoleModel'
import type {ConsolePage,Session} from './console/sessions'

type Actions={start:(page:ConsolePage,mode:Viewer)=>void,swap:()=>void,choose:(key:number,mode:Viewer)=>void}
type Frame={
  header:(subtitle:string,menu:()=>void,power?:()=>void)=>ReactNode,
  mini:boolean,full:boolean,floating:boolean,landscape:boolean,rotate:(enabled:boolean)=>void
  session:Session,peer?:Session,active:boolean
}&Actions&ReturnType<typeof useDisplay>
const FrameContext=createContext<Frame|null>(null)
export const useFrame=()=>useContext(FrameContext)!

type WindowProps=Actions&{children:(item:Session)=>ReactNode,floating:boolean,setFloat:(v:boolean)=>void,close:()=>void,sessions:Session[]}
export function Floating({children,floating,setFloat,close,sessions,start:open,swap,choose}:WindowProps){
  const front=sessions.at(-1)!,peer=sessions.at(-2)
  const name=label(front.page.resource)
  const box=useRef<HTMLDivElement>(null)
  const [mini,shrink]=useState(false),[full,expand]=useState(false),[landscape,rotate]=useState(false)
  const [auto,follow]=usePreference('console.autoResize',true)
  const [tucked,tuck]=useState(false)
  const display=useDisplay(box,full,landscape,floating,mini)
  const [pos,move]=useState({x:12,y:78})
  const start=useRef({x:0,y:0})
  useEffect(()=>{
    if(!floating)shrink(false)
    else {expand(false);rotate(false)}
  },[floating])
  useEffect(()=>{
    const el=box.current!
    function adjust(){
      if(!floating)return
      const canvas=el.querySelector('.console:not([hidden]) .vnc-surface canvas')
      if(canvas instanceof HTMLCanvasElement&&auto&&!mini&&canvas.width&&canvas.height){
        const scale=Math.min(1,(innerWidth-32)/canvas.width,Math.max(100,innerHeight-236)/canvas.height)
        el.style.width=Math.max(Math.min(340,innerWidth-20),canvas.width*scale+14)+'px'
        el.style.height=Math.max(260,canvas.height*scale+176)+'px'
      }
      move(p=>({x:Math.max(0,Math.min(p.x,innerWidth-el.offsetWidth)),y:Math.max(0,Math.min(p.y,innerHeight-el.offsetHeight))}))
    }
    if(!floating||mini||!auto){el.style.width='';el.style.height=''}
    const observer=new MutationObserver(adjust)
    if(floating&&auto)observer.observe(el,{subtree:true,childList:true,attributes:true,attributeFilter:['width','height']})
    window.addEventListener('resize',adjust);adjust()
    return ()=>{observer.disconnect();window.removeEventListener('resize',adjust)}
  },[floating,auto,mini,front.key])
  function header(subtitle:string,menu:()=>void,power?:()=>void){
    if(full)return <div className="full-tools">
      <Button icon={tucked?PanelBottomOpen:PanelBottomClose} aria-label={tucked?'展开会话工具':'隐藏会话工具'} onClick={()=>tuck(!tucked)}/>
      <Button icon={Minimize} aria-label="退出全屏" data-exit-full onClick={()=>expand(false)}/>
    </div>
    return <header className="remote-bar">
      <Button icon={ArrowLeft} variant="plain" aria-label="断开并返回" onClick={close}/>
      {floating&&<strong className="drag-handle" aria-label="移动浮窗" onPointerDown={e=>{
        start.current={x:e.clientX-pos.x,y:e.clientY-pos.y}
        e.currentTarget.setPointerCapture(e.pointerId)
      }} onPointerMove={e=>{
        if(!e.currentTarget.hasPointerCapture(e.pointerId))return
        move({x:Math.max(0,Math.min(innerWidth-box.current!.offsetWidth,e.clientX-start.current.x)),y:Math.max(0,Math.min(innerHeight-56,e.clientY-start.current.y))})
      }}><GripVertical size={20}/></strong>}
      {mini?<strong>{name}</strong>:<button className="session-title" aria-label={'连接方式 · '+name+' · '+subtitle} onClick={menu}>
        <span><b>{name}</b><small>{subtitle}</small></span><ChevronDown size={16}/>
      </button>}
      {floating?<>{!mini&&<Button icon={Scaling} aria-label="随远端分辨率调整窗口" aria-pressed={auto} variant={auto?'soft':'plain'} onClick={()=>follow(!auto)}/>}
        <Button icon={mini?Maximize2:Minimize2} aria-label={mini?'展开':'收起'} variant="plain" onClick={()=>shrink(!mini)}/>
      </>:<>
        {peer?<Button variant="soft" icon={ArrowLeftRight} aria-label={'切换到 '+sessionName(peer)} onClick={swap}/>:
          power&&<Button variant="plain" icon={Power} aria-label="电源" onClick={power}/>}
        <Button icon={Maximize} variant="plain" aria-label="全屏" onClick={()=>{tuck(!!box.current?.querySelector('.console:not([hidden]) .vnc-screen:not([hidden])'));expand(true)}}/>
      </>}
      <Button icon={PictureInPicture2} variant="plain" aria-label={floating?'返回全屏会话':'悬浮窗口'} onClick={()=>{shrink(false);setFloat(!floating)}}/>
    </header>
  }
  return <div ref={box} inert={display.preview} className={'viewer-window'+(floating?' floating':'')+(mini?' mini':'')+(full?' immersive':'')+(full&&tucked?' tucked':'')+(display.preview?' watching':'')} role="region" aria-label={'控制台 · '+name} style={floating?{left:pos.x,top:pos.y}:undefined}>
    {sessions.map(session=>{
      const active=session===front
      return <FrameContext.Provider key={session.key} value={{
        ...display,preview:active&&display.preview,
        header:active&&!display.preview?header:()=>null,mini:mini||!active||display.preview,full,floating,landscape,rotate,
        active,session,peer:active?peer:front,start:open,swap,choose
      }}>{children(session)}</FrameContext.Provider>
    })}
  </div>
}
