import type {Terminal} from '@xterm/xterm'
import {clamp,distance,type Point} from './geometry'
import {terminalKey} from './terminal'
type Gestures={keyboard:()=>void,read:()=>void,preview:(n:number)=>void,resize:(n:number)=>void}
export function terminalTouch(target:HTMLElement,t:Terminal,actions:Gestures){
  const touches=new Map<number,Point>()
  let start:Point|undefined,last:Point|undefined,when=0,direction='',rest=0
  let pinch=0,size=0
  function gap(){
    const [a,b]=touches.values()
    return distance(a,b)
  }
  function cancel(){
    touches.clear();pinch=0;start=last=undefined;actions.preview(0)
  }
  function scroll(delta:number,at:Point){
    rest+=delta
    const row=Math.max(10,target.clientHeight/t.rows)
    const count=Math.trunc(rest/row)
    if(!count)return
    rest%=row
    if(t.modes.mouseTrackingMode!=='none'){
      const screen=target.querySelector('.xterm-screen')
      screen?.dispatchEvent(new WheelEvent('wheel',{clientX:at.x,clientY:at.y,deltaY:count*row,bubbles:true,cancelable:true}))
    }else if(t.buffer.active.type==='alternate'){
      const seq=terminalKey(count>0?'↓':'↑',{},t.modes.applicationCursorKeysMode)
      t.input(seq.repeat(Math.min(Math.abs(count),8)),true)
    }else t.scrollLines(count)
  }
  function handle(e:PointerEvent){
    if(e.pointerType==='mouse')return
    e.preventDefault()
    const p={x:e.clientX,y:e.clientY}
    if(e.type==='pointerdown'){
      target.setPointerCapture(e.pointerId)
      touches.set(e.pointerId,p)
      if(touches.size===1){
        start=last=p;when=e.timeStamp;direction='';rest=0
      }else if(touches.size===2){
        pinch=Math.max(gap(),8)
        size=t.options.fontSize||14
        start=last=undefined
      }
      return
    }
    if(!touches.has(e.pointerId))return
    if(e.type==='pointercancel'||e.type==='lostpointercapture'){cancel();return}
    if(e.type==='pointerup'){
      touches.delete(e.pointerId)
      if(pinch&&touches.size===1){
        actions.resize(size);actions.preview(0);pinch=0
      }else if(!touches.size&&start&&!direction&&distance(start,p)<8){
        if(e.timeStamp-when>480)actions.read()
        else actions.keyboard()
      }
      return
    }
    touches.set(e.pointerId,p)
    if(pinch&&touches.size===2){
      size=clamp(Math.round((t.options.fontSize||14)*gap()/pinch),10,28)
      actions.preview(size)
    }else if(start&&last&&touches.size===1){
      if(!direction){
        if(distance(start,p)<7)return
        direction=Math.abs(start.x-p.x)>Math.abs(start.y-p.y)?'x':'y'
      }
      if(direction==='x')target.scrollLeft+=last.x-p.x
      else scroll(last.y-p.y,p)
      last=p
    }
  }
  const events=['pointerdown','pointermove','pointerup','pointercancel','lostpointercapture'] as const
  for(const event of events)target.addEventListener(event,handle)
  return ()=>{for(const event of events)target.removeEventListener(event,handle)}
}
