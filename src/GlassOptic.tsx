import {useLayoutEffect,useRef} from 'react'
import {bleed,lensMap,scale,type Edge} from './refraction'

// Some WebViews limit the backdrop to the visible bar. Carry the colours of
// adjacent surfaces to its lip without reading text, images or screen pixels.
function reflectPanels(top:HTMLElement){
  const app=top.closest<HTMLElement>('.app')!
  const stops=['--reflect-left','--reflect-middle','--reflect-right']
  let frame=0
  function paint(){
    frame=0
    const updates:Array<[HTMLElement,string[]]>=[]
    for(const lip of app.querySelectorAll<HTMLElement>('.glass-reflection')){
      const box=lip.getBoundingClientRect()
      if(!box.width)continue
      const y=lip.closest('nav')?box.top-22:box.bottom+22
      const tones=[.16,.5,.84].map(fraction=>{
        const hit=document.elementFromPoint(box.left+box.width*fraction,y)
        const panel=hit?.closest('.summary,.panel,.tabs')
        return panel&&app.contains(panel)?getComputedStyle(panel).backgroundColor:'transparent'
      })
      updates.push([lip,tones])
    }
    for(const [lip,tones] of updates)stops.forEach((name,i)=>{
      if(lip.style.getPropertyValue(name)!==tones[i])lip.style.setProperty(name,tones[i])
    })
  }
  function schedule(){if(!frame)frame=requestAnimationFrame(paint)}
  const resize=new ResizeObserver(schedule)
  resize.observe(app)
  resize.observe(top)
  const changes=new MutationObserver(schedule)
  changes.observe(app,{subtree:true,childList:true,attributeFilter:['hidden','inert']})
  app.addEventListener('scroll',schedule,{capture:true,passive:true})
  schedule()
  return ()=>{
    app.removeEventListener('scroll',schedule,true)
    changes.disconnect()
    resize.disconnect()
    cancelAnimationFrame(frame)
  }
}

// A bar can change size when it becomes a side rail, rotates or gains a line
// of text. Scrolling and dragging never regenerate the displacement map.
export function GlassOptic({bar}:{bar:'top'|'nav'}){
  const map=useRef<SVGFEImageElement>(null)
  const id='pve-lens-'+bar
  useLayoutEffect(()=>{
    if(bar==='top')return reflectPanels(map.current!.closest('i')!)
  },[bar])
  useLayoutEffect(()=>{
    const image=map.current!,pane=image.closest('i')!,host=pane.parentElement!
    if(!CSS.supports('backdrop-filter','url("#'+id+'")'))return
    let last=''
    function measure(){
      const width=pane.clientWidth,height=pane.clientHeight
      if(!width||!height)return
      const edge:Edge=bar==='top'?'bottom':matchMedia('(min-width:860px)').matches?'rail':'top'
      const radius=parseFloat(getComputedStyle(host).borderTopLeftRadius)
      const shape=[width,height,radius,edge].join('/')
      if(shape===last)return
      last=shape
      const {data,cols,rows}=lensMap(width,height,radius,edge)
      const canvas=document.createElement('canvas')
      canvas.width=cols
      canvas.height=rows
      const context=canvas.getContext('2d')
      if(!context)return
      context.putImageData(new ImageData(data,cols,rows),0,0)
      const extra=edge==='rail'?0:bleed
      image.setAttribute('width',String(width))
      image.setAttribute('height',String(height+extra))
      image.setAttribute('href',canvas.toDataURL())
      host.style.setProperty('--overscan',extra+'px')
      host.style.setProperty('--refraction','url("#'+id+'")')
    }
    const sizes=new ResizeObserver(measure)
    sizes.observe(pane)
    measure()
    return ()=>{
      sizes.disconnect()
      host.style.removeProperty('--overscan')
      host.style.removeProperty('--refraction')
    }
  },[bar,id])
  return <i className="glass-optic" aria-hidden="true"><svg width="0" height="0">
    <defs>
      <filter id={id} x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
        <feImage ref={map} x="0" y="0" preserveAspectRatio="none" result="offsets"/>
        <feDisplacementMap colorInterpolationFilters="sRGB" in="SourceGraphic" in2="offsets" scale={scale} xChannelSelector="R" yChannelSelector="G"/>
      </filter>
    </defs>
  </svg><span className="glass-reflection"/></i>
}
