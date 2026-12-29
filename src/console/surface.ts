import {align,desktopArea,fitScale,type PointerMode} from './geometry'
import {PointerController} from './pointer'
import {holdFeedback} from './hold'
import type {Channel} from './channel'

type Options={mode:PointerMode,readOnly:boolean,speed:number,showCursor:boolean,split:boolean,lens:boolean,ratio:number,preview:boolean,floating:boolean}
export type ViewInfo={width:number,height:number,scale:number,drag:boolean,remote:boolean}
export function attachSurface(
  surface:HTMLElement,cursor:HTMLElement,socket:Channel,report:(v:ViewInfo)=>void,
  afterClick:()=>void,focus:()=>void,options:Options,initial:'fit'|'clip'|'remote'
){
  const screen=surface.parentElement!
  const hold=holdFeedback(screen,'松开点右键')
  const canvas=surface.querySelector('canvas')!
  const lens=screen.querySelector<HTMLCanvasElement>('.pointer-lens canvas')!
  const glass=lens.parentElement!
  const zone=screen.querySelector<HTMLElement>('.touch-zone')!
  const ctx=lens.getContext('2d',{alpha:false})!
  const frame=()=>({width:canvas.width,height:canvas.height})
  function box(){
    const area={width:screen.clientWidth||1,height:screen.clientHeight||1}
    const view=desktopArea(frame(),area,options.mode==='pad'&&options.split&&!options.readOnly,options.ratio)
    zone.hidden=view.height===area.height
    screen.style.setProperty('--desktop-height',zone.hidden?'100%':view.height+'px')
    return view
  }
  let paint=0,last:ViewInfo|undefined
  let closed=false,fade=0
  function hideLens(){glass.hidden=true;clearTimeout(fade)}
  function preview(y:number){
    if(!options.lens||pointer.mode!=='pad'||options.readOnly)return
    clearTimeout(fade)
    glass.hidden=false
    glass.classList.toggle('above',zone.hidden&&y>pointer.box.height/2)
    glass.classList.toggle('below',zone.hidden&&y<=pointer.box.height/2)
    draw()
  }
  function draw(){
    if(paint||closed)return
    paint=requestAnimationFrame(()=>{
      paint=0
      const {frame,held,cursor:p}=pointer
      const view=options.preview?align(frame,pointer.box,fitScale(frame,pointer.box)):pointer.view
      if(!pointer.canHold)hold.cancel()
      canvas.style.transform='translate3d('+view.x+'px,'+view.y+'px,0) scale('+view.scale+')'
      cursor.style.transform='translate3d('+p.x+'px,'+p.y+'px,0)'
      cursor.hidden=options.readOnly||pointer.mode==='pan'||(!options.showCursor&&pointer.mode==='touch')
      if(!glass.hidden&&canvas.width&&canvas.height){
        ctx.fillStyle='#0e1217';ctx.fillRect(0,0,lens.width,lens.height)
        ctx.imageSmoothingEnabled=false
        const {x,y}=pointer.position
        ctx.drawImage(canvas,Math.round(x)-44,Math.round(y)-24,88,48,0,0,lens.width,lens.height)
      }
      const v={...frame,scale:Math.round(view.scale*100),drag:held,remote:pointer.display==='remote'}
      if(v.scale!==last?.scale||v.drag!==last.drag||v.remote!==last.remote||v.width!==last.width||v.height!==last.height)report(last=v)
    })
  }
  const pointer=new PointerController(frame(),box(),bytes=>socket.send(bytes),draw,afterClick)
  function configure(next:Options){
    hideLens()
    options=next
    pointer.configure(next.mode,next.readOnly)
    pointer.floating(next.floating)
    pointer.speed=next.speed
    resize()
    draw()
  }
  pointer.reset(initial)
  configure(options)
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
  let strip:{id:number,y:number}|undefined
  function handle(e:PointerEvent){
    if(e.target instanceof Element&&e.target.closest('.pad-divider'))return
    if(e.type==='pointercancel'||e.type==='lostpointercapture'){
      if(capture.delete(e.pointerId)){pointer.cancel();strip=undefined;hideLens();hold.cancel()}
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
    if(e.pointerType==='touch'){
      if(e.type==='pointerdown'&&capture.size===1&&!zone.hidden&&at.y>=pointer.box.height&&at.x>=pointer.box.width-48){
        strip={id:e.pointerId,y:at.y}
      }
      if(strip){
        if(e.pointerId===strip.id&&e.type==='pointermove'&&Math.abs(at.y-strip.y)>=18){
          pointer.wheel(strip.y-at.y);strip.y=at.y
        }
        if(!capture.size)strip=undefined
        return
      }
      if(capture.size===1&&e.type!=='pointerup')preview(at.y)
      else if(e.type==='pointerup'&&!capture.size)fade=window.setTimeout(hideLens,850)
      else hideLens()
    }
    if(e.pointerType==='mouse'&&pointer.mode!=='pan'&&!options.readOnly)pointer.mouse(at,e.buttons)
    else if(e.type==='pointerdown')pointer.down(e.pointerId,at,e.timeStamp)
    else if(e.type==='pointermove')pointer.move(e.pointerId,at)
    else pointer.end(e.pointerId,at,e.timeStamp)
    if(!pointer.canHold)hold.cancel()
    else if(e.type==='pointerdown')hold.begin()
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
  function setRatio(ratio:number){
    options={...options,ratio}
    hideLens()
    resize()
  }
  return {pointer,configure,setRatio,dispose(){
    closed=true
    hold.cancel()
    hideLens()
    pointer.cancel()
    observer.disconnect()
    cancelAnimationFrame(paint)
    for(const event of events)screen.removeEventListener(event,handle)
    screen.removeEventListener('wheel',wheel)
  }}
}
