import {useLayoutEffect,useRef} from 'react'

// Read geometry on layout changes. A drag only updates the material under the finger.
export function useLens(active:string) {
  const node=useRef<HTMLDivElement>(null)
  useLayoutEffect(()=>{
    const bar=node.current
    if(!bar)return
    const current=bar.querySelector<HTMLButtonElement>('button[aria-current],button[aria-pressed="true"]')
    if(!current)return
    function align(){
      if(!bar||!current?.offsetWidth)return
      bar.style.setProperty('--lens-w',current.offsetWidth+'px')
      bar.style.setProperty('--lens-h',current.offsetHeight+'px')
      bar.style.setProperty('--lens-x',current.offsetLeft+'px')
      bar.style.setProperty('--lens-y',current.offsetTop+'px')
    }
    align()
    const observer=new ResizeObserver(align)
    observer.observe(bar)
    for(const button of bar.children)observer.observe(button)
    const frame=requestAnimationFrame(()=>bar.classList.add('settled'))
    const reduced=matchMedia('(prefers-reduced-motion:reduce)')
    let drag:{id:number,start:number,last:number,time:number,rect:DOMRect,vertical:boolean,buttons:HTMLButtonElement[]}|undefined
    let target:HTMLButtonElement|undefined,preview=0
    function start(e:PointerEvent){
      if(!bar||!e.isPrimary||e.button!==0)return
      const rect=bar.getBoundingClientRect()
      const vertical=rect.height>rect.width
      const buttons=Array.from(bar.querySelectorAll<HTMLButtonElement>(':scope > button:not(.expand)'))
      if(buttons.some(b=>b.contains(e.target as Node))){
        const start=vertical?e.clientY:e.clientX
        drag={id:e.pointerId,start,last:start,time:e.timeStamp,rect,vertical,buttons}
      }
    }
    function move(e:PointerEvent){
      if(!bar||!drag||e.pointerId!==drag.id)return
      const {vertical,rect,buttons,start}=drag
      const axis=vertical?e.clientY:e.clientX
      if(!target&&Math.abs(axis-start)<9)return
      if(!target)bar.setPointerCapture(e.pointerId)
      const speed=Math.min(1,Math.abs(axis-drag.last)/Math.max(8,e.timeStamp-drag.time)/1.6)
      drag.last=axis
      drag.time=e.timeStamp
      cancelAnimationFrame(preview)
      const coord=axis-(vertical?rect.top:rect.left)
      const center=(b:HTMLButtonElement)=>vertical?b.offsetTop+b.offsetHeight/2:b.offsetLeft+b.offsetWidth/2
      target=buttons.reduce((a,b)=>Math.abs(center(a)-coord)<Math.abs(center(b)-coord)?a:b)
      if(reduced.matches||document.documentElement.classList.contains('solid')||matchMedia('(prefers-reduced-transparency:reduce)').matches)return
      const selected=target
      const half=(vertical?selected.offsetHeight:selected.offsetWidth)/2
      const limit=vertical?rect.height:rect.width
      const stretch=1.04+speed*.14,cross=1.09-speed*.08
      const inset=half*stretch+1
      const offset=Math.max(inset,Math.min(limit-inset,coord))-center(selected)
      preview=requestAnimationFrame(()=>{
        bar.classList.add('tracking')
        for(const b of buttons)b.toggleAttribute('data-aim',b===selected)
        bar.style.setProperty('--stretch-x',String(vertical?cross:stretch))
        bar.style.setProperty('--stretch-y',String(vertical?stretch:cross))
        bar.style.setProperty('--lens-x',selected.offsetLeft+(vertical?0:offset)+'px')
        bar.style.setProperty('--lens-y',selected.offsetTop+(vertical?offset:0)+'px')
        bar.style.setProperty('--lens-w',selected.offsetWidth+'px')
        bar.style.setProperty('--lens-h',selected.offsetHeight+'px')
        illuminate(bar,rect,e)
      })
    }
    function end(e:PointerEvent){
      // Touch implicitly captures the pressed child. Its lost event bubbles when
      // capture transfers to the bar, while our drag is still in progress.
      if(e.type==='lostpointercapture'&&e.target!==bar)return
      if(!bar||!drag||e.pointerId!==drag.id)return
      const {rect}=drag
      const button=target
      drag=target=undefined
      if(!button)return
      cancelAnimationFrame(preview)
      bar.classList.remove('tracking')
      for(const b of bar.querySelectorAll('[data-aim]'))b.removeAttribute('data-aim')
      align()
      if(e.type==='pointerup'&&e.clientX>=rect.left&&e.clientX<=rect.right&&e.clientY>=rect.top&&e.clientY<=rect.bottom)button.click()
    }
    bar.addEventListener('pointerdown',start)
    bar.addEventListener('pointermove',move)
    bar.addEventListener('pointerup',end)
    bar.addEventListener('pointercancel',end)
    bar.addEventListener('lostpointercapture',end)
    return ()=>{
      cancelAnimationFrame(frame);cancelAnimationFrame(preview);observer.disconnect()
      bar.classList.remove('tracking')
      for(const b of bar.querySelectorAll('[data-aim]'))b.removeAttribute('data-aim')
      bar.removeEventListener('pointerdown',start)
      bar.removeEventListener('pointermove',move)
      bar.removeEventListener('pointerup',end)
      bar.removeEventListener('pointercancel',end)
      bar.removeEventListener('lostpointercapture',end)
    }
  },[active])
  return node
}
export function glint(e:React.PointerEvent<HTMLElement>){
  const bar=e.currentTarget
  illuminate(bar,bar.getBoundingClientRect(),e)
}
function illuminate(bar:HTMLElement,rect:DOMRect,e:{clientX:number,clientY:number}){
  const x=e.clientX-rect.left,y=e.clientY-rect.top
  bar.style.setProperty('--glint-x',x+'px')
  bar.style.setProperty('--glint-y',y+'px')
  bar.style.setProperty('--light-direction',((x/rect.width-.5)*132+(y/rect.height-.5)*26)+'deg')
}
