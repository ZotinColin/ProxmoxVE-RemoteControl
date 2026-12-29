import {useLayoutEffect,useRef} from 'react'

// Measure the active segment, including labels widened by Android font scaling.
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
    return ()=>{cancelAnimationFrame(frame);observer.disconnect()}
  },[active])
  return node
}
export function glint(e:React.PointerEvent<HTMLElement>){
  const bar=e.currentTarget
  const rect=bar.getBoundingClientRect()
  bar.style.setProperty('--glint-x',e.clientX-rect.left+'px')
  bar.style.setProperty('--glint-y',e.clientY-rect.top+'px')
}
