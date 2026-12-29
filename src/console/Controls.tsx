import {useEffect,useRef,type ReactNode,type RefObject} from 'react'
import {ClipboardPaste,RotateCw,type LucideIcon} from 'lucide-react'
import {native} from '../core'
import {Button} from '../ui'
import {useFrame} from '../Floating'
import {hardwareAction,namesForKey,repeatKeys} from './keys'
import {keyCaption} from './layout'

export function DockButton({icon:Icon,label,title,pressed,onClick,disabled}:{icon:LucideIcon,label:string,title?:string,pressed?:boolean,onClick:()=>void,disabled?:boolean}){
  return <button type="button" className="dock-button" aria-label={title||label} aria-pressed={pressed}
    onMouseDown={e=>e.preventDefault()} onClick={onClick} disabled={disabled}><Icon size={21}/><span>{label}</span></button>
}
export function Toggle({value,change,children}:{value:boolean,change:(value:boolean)=>void,children:ReactNode}){
  return <label className="session-switch"><span>{children}</span><input type="checkbox" role="switch" checked={value} onChange={e=>change(e.target.checked)}/></label>
}
export function Orientation(){
  const {floating,landscape,rotate,awake,keep}=useFrame()
  return floating?null:<>
    <Toggle value={landscape} change={rotate}><RotateCw size={17}/> 横屏显示</Toggle>
    <Toggle value={awake} change={keep}>前台会话保持亮屏</Toggle>
  </>
}
export function Key({name,press,pressed,locked,disabled}:{name:string,press:(s:string)=>void,pressed?:boolean,locked?:boolean,disabled?:boolean}){
  const timer=useRef(0),repeating=useRef(false),callback=useRef(press)
  callback.current=press
  const stop=()=>{clearTimeout(timer.current)}
  useEffect(()=>{
    if(disabled||!repeatKeys.includes(name)){stop();return}
    window.addEventListener('blur',stop)
    return ()=>{stop();window.removeEventListener('blur',stop)}
  },[disabled,name])
  return <button type="button" disabled={disabled} className={'remote-key'+(locked?' held':'')} aria-pressed={pressed}
    aria-label={namesForKey[name]||name} onMouseDown={e=>e.preventDefault()}
    onPointerDown={e=>{
      repeating.current=false
      if(!repeatKeys.includes(name)||!e.isPrimary||e.button!==0)return
      e.currentTarget.setPointerCapture(e.pointerId)
      const tick=()=>{repeating.current=true;callback.current(name);timer.current=window.setTimeout(tick,76)}
      timer.current=window.setTimeout(tick,400)
    }} onPointerCancel={stop} onLostPointerCapture={stop} onPointerUp={stop}
    onClick={e=>{if(!repeating.current||!e.detail)press(name);repeating.current=false}}>{keyCaption(name)}</button>
}

// A sentinel makes Backspace observable even with IMEs which only emit input events.
// Keep the IME's composing value intact until commit, then erase it from the WebView.
const mark='\u200b'
export function Ime({input,active,send,press,paste,disabled}:{
  input:RefObject<HTMLInputElement|null>,active:(on:boolean)=>void,send:(text:string)=>void,
  press:(key:string,hardware?:string[])=>void,paste:(text:string)=>void,disabled:boolean
}){
  const composing=useRef(false)
  const commit=(field:HTMLInputElement)=>{
    if(disabled||composing.current)return
    const value=field.value
    field.value=mark
    field.setSelectionRange(1,1)
    const text=value.replace(mark,'')
    if(!value)press('退格')
    else if(text)send(text)
  }
  return <input ref={input} aria-label="远端键盘" type="password" enterKeyHint="enter" tabIndex={-1} className="session-ime"
    autoCapitalize="off" autoCorrect="off" autoComplete="off" spellCheck={false} disabled={disabled}
    onFocus={e=>{e.currentTarget.value=mark;e.currentTarget.setSelectionRange(1,1);active(true)}}
    onBlur={e=>{composing.current=false;e.currentTarget.value='';active(false)}}
    onPaste={e=>{e.preventDefault();paste(e.clipboardData.getData('text'))}}
    onCompositionStart={()=>composing.current=true}
    onCompositionEnd={e=>{composing.current=false;commit(e.currentTarget)}}
    onInput={e=>{if(!(e.nativeEvent as InputEvent).isComposing)commit(e.currentTarget)}}
    onKeyDown={e=>{
      if(composing.current||e.nativeEvent.isComposing||e.keyCode===229||e.getModifierState('AltGraph'))return
      const action=hardwareAction(e)
      if(action){e.preventDefault();press(action.key,action.mods)}
    }}/>
}

export async function readClipboard():Promise<string>{
  return window.Native?native<string>('pasteText'):navigator.clipboard.readText()
}
export async function copyConsoleText(text:string){
  if(window.Native)await native('copyConsoleText',{text})
  else await navigator.clipboard.writeText(text)
}
export function PasteButton({onText,onError}:{onText:(s:string)=>void,onError:(s:string)=>void}){
  return <Button icon={ClipboardPaste} onClick={async()=>{
    try{onText(await readClipboard())}catch(e){onError((e as Error).message||'请在输入框长按粘贴')}
  }}>从手机粘贴</Button>
}
