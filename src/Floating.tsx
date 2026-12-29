import {useEffect,useRef,useState,type ReactNode} from 'react'
import {ArrowLeft,Maximize2,Minimize2,PictureInPicture2,Scaling} from 'lucide-react'
import {Button} from './ui'
import {usePreference} from './core'
export function Floating({children,floating,setFloat,close,name}:{children:ReactNode,floating:boolean,setFloat:(v:boolean)=>void,close:()=>void,name:string}){
  const box=useRef<HTMLDivElement>(null)
  const [mini,shrink]=useState(false)
  const [auto,follow]=usePreference('console.autoResize',true)
  const [pos,move]=useState({x:12,y:78})
  const start=useRef({x:0,y:0})
  useEffect(()=>{
    const el=box.current!
    function adjust(){
      if(!floating)return
      const canvas=el.querySelector('canvas')
      if(canvas&&auto&&!mini){
        const scale=Math.min(1,(innerWidth-20)/canvas.width,Math.max(100,innerHeight-220)/canvas.height)
        if(canvas.width&&canvas.height){
          el.style.width=Math.max(Math.min(340,innerWidth-20),canvas.width*scale+14)+'px'
          el.style.height=Math.max(260,canvas.height*scale+158)+'px'
        }
      }
      move(p=>({x:Math.max(0,Math.min(p.x,innerWidth-el.offsetWidth)),y:Math.max(0,Math.min(p.y,innerHeight-el.offsetHeight))}))
    }
    if(!floating||mini){el.style.width='';el.style.height=''}
    const observer=new MutationObserver(adjust)
    if(floating&&auto)observer.observe(el,{subtree:true,childList:true,attributes:true,attributeFilter:['width','height']})
    window.addEventListener('resize',adjust);adjust()
    return ()=>{observer.disconnect();window.removeEventListener('resize',adjust)}
  },[floating,auto,mini])
  return <div ref={box} className={'viewer-window'+(floating?' floating':'')+(mini?' mini':'')} role="region" aria-label={name} style={floating?{left:pos.x,top:pos.y}:undefined}>
    <header className="remote-bar">
      <Button icon={ArrowLeft} variant="plain" aria-label="断开并返回" onClick={close}/>
      <strong onPointerDown={e=>{
        if(!floating)return
        start.current={x:e.clientX-pos.x,y:e.clientY-pos.y}
        e.currentTarget.setPointerCapture(e.pointerId)
      }} onPointerMove={e=>{
        if(!floating||!e.currentTarget.hasPointerCapture(e.pointerId))return
        move({x:Math.max(0,Math.min(innerWidth-box.current!.offsetWidth,e.clientX-start.current.x)),y:Math.max(0,Math.min(innerHeight-56,e.clientY-start.current.y))})
      }}>{name}</strong>
      {floating&&<>
        <Button icon={Scaling} aria-label="随远端分辨率调整窗口" aria-pressed={auto} variant={auto?'soft':'plain'} onClick={()=>follow(!auto)}/>
        <Button icon={mini?Maximize2:Minimize2} aria-label={mini?'展开':'收起'} variant="plain" onClick={()=>shrink(!mini)}/>
      </>}
      <Button icon={PictureInPicture2} variant="plain" aria-label={floating?'返回全屏会话':'悬浮窗口'} onClick={()=>{shrink(false);setFloat(!floating)}}/>
    </header>
    {children}
  </div>
}
