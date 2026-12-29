import {useEffect,useState,type RefObject} from 'react'
import {native} from '../core'

// Explicitly opt in. Do not shrink the remote framebuffer or pseudo-terminal to
// the size of the Android overlay. The app displays the existing session there.
export function useDisplay(box:RefObject<HTMLElement|null>,full:boolean,landscape:boolean,floating:boolean,mini:boolean){
  const [awake,keep]=useState(false)
  const [preview,show]=useState(false)
  const [supported,support]=useState(false)
  const lit=awake&&!floating&&!mini&&!preview
  useEffect(()=>{
    if(window.Native)void native<boolean>('consoleDisplay',{full,landscape,awake:lit}).then(support).catch(()=>{})
  },[full,landscape,lit])
  useEffect(()=>{
    const change=(event:Event)=>show((event as CustomEvent<boolean>).detail)
    window.addEventListener('console-pip',change)
    return ()=>{
      window.removeEventListener('console-pip',change)
      if(window.Native)void native('consoleDisplay',{full:false,landscape:false,awake:false}).catch(()=>{})
    }
  },[])
  async function watch(){
    if(!box.current?.querySelector('.console:not([hidden]) .console-dock'))throw Error('连接成功后才能打开画中画')
    const canvas=box.current?.querySelector<HTMLCanvasElement>('.console:not([hidden]) .vnc-surface canvas')
    const ratio=canvas?.width&&canvas.height?canvas.width/canvas.height:16/9
    show(true)
    try{
      // Release held keys and hide the connection sheet before Android snapshots the UI.
      await new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())))
      if(!box.current||!await native<boolean>('consolePip',{ratio}))throw Error('无法打开画中画')
    }catch{
      show(false)
      throw Error('无法打开画中画，请检查系统的画中画权限。')
    }
  }
  return {awake,keep,preview,watch:supported&&!floating&&!mini?watch:undefined}
}
