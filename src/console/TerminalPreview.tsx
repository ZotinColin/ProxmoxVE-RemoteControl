import {useEffect,useRef} from 'react'
import type {Terminal} from '@xterm/xterm'

// Read a few physical rows around the live cursor without resizing the PTY or
// feeding preview data into the keyboard, selection or the clipboard.
export function TerminalPreview({terminal}:{terminal:Terminal}){
  const box=useRef<HTMLPreElement>(null)
  useEffect(()=>{
    const el=box.current!
    let timer=0
    function render(){
      timer=0
      const buffer=terminal.buffer.active
      const count=Math.max(1,Math.floor(el.clientHeight/parseFloat(getComputedStyle(el).lineHeight)))
      const top=buffer.baseY+Math.max(0,buffer.cursorY-count+1)
      const lines:string[]=[]
      for(let y=top;y<Math.min(buffer.length,top+count);y++){
        lines.push(buffer.getLine(y)?.translateToString(true)??'')
      }
      el.textContent=lines.join('\n')
    }
    function queue(){if(!timer)timer=window.setTimeout(render,200)}
    const sub=terminal.onWriteParsed(queue),observer=new ResizeObserver(queue)
    observer.observe(el)
    render()
    return ()=>{clearTimeout(timer);observer.disconnect();sub.dispose()}
  },[terminal])
  return <pre className="terminal-preview" ref={box}/>
}
