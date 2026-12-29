import {useLayoutEffect,useRef} from 'react'
import {lensMap,scale} from './refraction'

// Extend the scrollport, not the tappable area. Negative margins and matching
// padding cancel exactly, keeping scrollTop and the first/last row positions.
export function watchGlass(app:HTMLElement){
  const bar=app.querySelector<HTMLElement>('.app-bar')!
  const nav=app.querySelector<HTMLElement>(':scope>nav'),dock=app.querySelector('.activity-dock')
  const surfaces=nav?[bar,nav]:[bar]
  const main=app.querySelector<HTMLElement>(':scope>main:not([hidden])')!
  const mode=matchMedia('(prefers-reduced-transparency:reduce)')
  const rail=matchMedia('(min-width:860px)')
  let frame=0,panels:Element[]=[]
  function length(el:HTMLElement){
    const style=getComputedStyle(el)
    return el.getBoundingClientRect().height+parseFloat(style.marginTop)+parseFloat(style.marginBottom)
  }
  function measure(){
    const enabled=!mode.matches&&CSS.supports('backdrop-filter','blur(1px)')
    app.style.setProperty('--under-top',(enabled?length(bar):0)+'px')
    app.style.setProperty('--under-bottom',(enabled&&nav&&!dock&&!rail.matches?length(nav):0)+'px')
    light()
  }
  // Decide contrast from known dark surfaces only. Colour, text, graphs and
  // shadows all come straight from the compositor, never a captured image.
  function light(){
    frame=0
    const bounds=panels.map(panel=>panel.getBoundingClientRect())
    const areas=surfaces.map(el=>el.getBoundingClientRect())
    const resting=main.scrollTop<1
    surfaces.forEach((el,i)=>{
      const area=areas[i]
      let cover=0
      for(const rect of bounds){
        const w=Math.max(0,Math.min(rect.right,area.right)-Math.max(rect.left,area.left))
        const h=Math.max(0,Math.min(rect.bottom,area.bottom)-Math.max(rect.top,area.top))
        cover+=w*h/(area.width*area.height)
      }
      const guard=String(Math.max(0,Math.round(Math.min(cover,1-cover)*18)/10))
      el.toggleAttribute('data-night',cover>.5)
      if(el.style.getPropertyValue('--guard')!==guard)el.style.setProperty('--guard',guard)
    })
    if(app.hasAttribute('data-rest')!==resting)app.toggleAttribute('data-rest',resting)
  }
  function schedule(){if(!frame)frame=requestAnimationFrame(light)}
  function refresh(){
    panels=Array.from(main.querySelectorAll('.summary,.log'))
    schedule()
  }
  const sizes=new ResizeObserver(measure)
  sizes.observe(bar)
  sizes.observe(app)
  if(nav)sizes.observe(nav)
  const changes=new MutationObserver(refresh)
  changes.observe(main,{childList:true,subtree:true})
  main.addEventListener('scroll',schedule,{passive:true})
  mode.addEventListener('change',measure)
  rail.addEventListener('change',measure)
  refresh()
  measure()
  return ()=>{
    main.removeEventListener('scroll',schedule)
    mode.removeEventListener('change',measure)
    rail.removeEventListener('change',measure)
    sizes.disconnect()
    changes.disconnect()
    cancelAnimationFrame(frame)
    app.style.removeProperty('--under-top')
    app.style.removeProperty('--under-bottom')
    app.removeAttribute('data-rest')
    for(const el of surfaces){
      el.removeAttribute('data-night')
      el.style.removeProperty('--guard')
    }
  }
}

// The lens field changes with the shape only. The compositor refracts the
// current backdrop on every frame without regenerating or reading it in JS.
export function GlassOptic({bar}:{bar:'top'|'nav'}){
  const map=useRef<SVGFEImageElement>(null)
  const id='pve-lens-'+bar
  useLayoutEffect(()=>{
    const image=map.current!,pane=image.closest('i')!,host=pane.parentElement!
    if(!CSS.supports('filter','url("#'+id+'")'))return
    let last=''
    function measure(){
      const width=pane.clientWidth,height=pane.clientHeight
      if(!width||!height)return
      const radius=parseFloat(getComputedStyle(host).borderTopLeftRadius)
      const shape=[width,height,radius].join('/')
      if(shape===last)return
      last=shape
      const {data,cols,rows}=lensMap(width,height,radius)
      const canvas=document.createElement('canvas')
      canvas.width=cols
      canvas.height=rows
      const context=canvas.getContext('2d')
      if(!context)return
      context.putImageData(new ImageData(data,cols,rows),0,0)
      image.setAttribute('width',String(width))
      image.setAttribute('height',String(height))
      image.setAttribute('href',canvas.toDataURL())
      host.style.setProperty('--refraction','url("#'+id+'")')
    }
    const sizes=new ResizeObserver(measure)
    sizes.observe(pane)
    measure()
    return ()=>{
      sizes.disconnect()
      host.style.removeProperty('--refraction')
    }
  },[id])
  return <i className="glass-optic" aria-hidden="true"><svg width="0" height="0">
    <defs>
      <filter id={id} x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
        <feImage ref={map} x="0" y="0" preserveAspectRatio="none" result="offsets"/>
        <feDisplacementMap colorInterpolationFilters="sRGB" in="SourceGraphic" in2="offsets" scale={scale} xChannelSelector="R" yChannelSelector="G"/>
      </filter>
    </defs>
  </svg></i>
}
