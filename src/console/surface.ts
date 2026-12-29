import {type PointerMode} from './geometry'
import {PointerController} from './pointer'
import type {Channel} from './channel'

type Options={mode:PointerMode,readOnly:boolean,speed:number,showCursor:boolean}
export type ViewInfo={width:number,height:number,scale:number,drag:boolean}
export function attachSurface(
  surface:HTMLElement,cursor:HTMLElement,socket:Channel,report:(v:ViewInfo)=>void,
  afterClick:()=>void,focus:()=>void,options:Options,initial:'fit'|'clip'|'remote'
){
  const screen=surface.parentElement!
  const canvas=surface.querySelector('canvas')!
  const frame=()=>({width:canvas.width,height:canvas.height})
  const box=()=>({width:screen.clientWidth||1,height:screen.clientHeight||1})
  let paint=0,last:ViewInfo|undefined
  let closed=false
  function draw(){
    if(paint||closed)return
    paint=requestAnimationFrame(()=>{
      paint=0
      const {view,frame,held,cursor:p}=pointer
      canvas.style.transform='translate3d('+view.x+'px,'+view.y+'px,0) scale('+view.scale+')'
      cursor.style.transform='translate3d('+p.x+'px,'+p.y+'px,0)'
      cursor.hidden=options.readOnly||pointer.mode==='pan'||(!options.showCursor&&pointer.mode==='touch')
      const v={...frame,scale:Math.round(view.scale*100),drag:held}
      if(v.scale!==last?.scale||v.drag!==last.drag||v.width!==last.width||v.height!==last.height)report(last=v)
    })
  }
  const pointer=new PointerController(frame(),box(),bytes=>socket.send(bytes),draw,afterClick)
  function configure(next:Options){
    options=next
    pointer.configure(next.mode,next.readOnly)
    pointer.speed=next.speed
    draw()
  }
  configure(options)
  pointer.reset(initial)
  function resize(){
    if(screen.clientWidth&&screen.clientHeight&&canvas.width&&canvas.height)pointer.resize(frame(),box())
  }
  const observer=new ResizeObserver(resize)
  observer.observe(screen);observer.observe(canvas)
  const point=(e:PointerEvent|WheelEvent)=>{
    const rect=screen.getBoundingClientRect()
    return {x:e.clientX-rect.left,y:e.clientY-rect.top}
  }
  const capture=new Set<number>()
  function handle(e:PointerEvent){
    if(e.type==='pointercancel'||e.type==='lostpointercapture'){
      if(capture.delete(e.pointerId))pointer.cancel()
      return
    }
    e.preventDefault()
    if(e.type==='pointerdown'){
      if(!options.readOnly)focus()
      screen.setPointerCapture(e.pointerId)
      capture.add(e.pointerId)
    }
    if(e.type==='pointerup')capture.delete(e.pointerId)
    const at=point(e)
    if(e.pointerType==='mouse'&&pointer.mode!=='pan'&&!options.readOnly)pointer.mouse(at,e.buttons)
    else if(e.type==='pointerdown')pointer.down(e.pointerId,at,e.timeStamp)
    else if(e.type==='pointermove')pointer.move(e.pointerId,at)
    else pointer.end(e.pointerId,at,e.timeStamp)
  }
  function wheel(e:WheelEvent){
    e.preventDefault()
    if(e.ctrlKey){pointer.zoom(pointer.view.scale*(e.deltaY>0?.88:1.12));return}
    if(options.readOnly||pointer.mode==='pan')return
    pointer.mouse(point(e),e.buttons)
    if(e.deltaY)pointer.wheel(e.deltaY)
    if(e.deltaX)pointer.wheel(e.deltaX,true)
  }
  const events=['pointerdown','pointermove','pointerup','pointercancel','lostpointercapture'] as const
  for(const event of events)screen.addEventListener(event,handle)
  screen.addEventListener('wheel',wheel,{passive:false})
  return {pointer,configure,dispose(){
    closed=true
    pointer.cancel()
    observer.disconnect()
    cancelAnimationFrame(paint)
    for(const event of events)screen.removeEventListener(event,handle)
    screen.removeEventListener('wheel',wheel)
  }}
}
