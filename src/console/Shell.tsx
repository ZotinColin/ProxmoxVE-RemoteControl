import {useEffect,useRef,useState} from 'react'
import {ArrowDownToLine,Braces,Command,Keyboard,KeyboardOff,RefreshCw,ScrollText,SlidersHorizontal,SquarePen} from 'lucide-react'
import {useApp,usePreference} from '../core'
import {Button,Field,Sheet,State,Tabs} from '../ui'
import {useFrame} from '../Floating'
import {monospace} from '../consoleModel'
import {Composer} from './Composer'
import {KeyLayout,LayoutButton,useKeyLayout} from './KeyLayout'
import {TerminalPreview} from './TerminalPreview'
import {Output} from './Output'
import {DockButton,Ime,Key,Orientation,Toggle} from './Controls'
import {arrows,functionKeys,navigation,riskyPaste} from './keys'
import {shortcuts,symbolKeys,terminalKey,transcript,type ToggleKeys} from './terminal'
import {palettes,useTerminal,type TerminalProps} from './useTerminal'
import '@xterm/xterm/css/xterm.css'
import './terminal.css'

const modifiers=['Ctrl','Alt','Shift']
export function Shell(props:TerminalProps){
  const {demo,toast}=useApp()
  const {mini,preview:watching,floating}=useFrame()
  const layout=useKeyLayout('shell')
  const target=useRef<HTMLDivElement>(null),ime=useRef<HTMLInputElement>(null)
  const [panel,show]=useState(''),[typing,type]=useState(false),[initial,stage]=useState('')
  const [draft,saveDraft]=useState('')
  // Freeze the previous connection's snapshot across ordinary renders. A new
  // terminal is mounted only on a new connection, not when switching sessions.
  const [previous]=useState(props.previous)
  const [font,style]=usePreference('console.font',monospace)
  const [palette,change]=usePreference<keyof typeof palettes>('console.theme','dark')
  const [top,move]=usePreference('console.top',false),[compact,hide]=usePreference('terminal.compact',false)
  const [wide,fix]=usePreference('terminal.wide',false),[blink,flash]=usePreference('terminal.blink',true)
  const [backspace,erase]=usePreference('terminal.bs',false)
  const [swipe,allowSwipe]=usePreference('terminal.swipe',true)
  const [mods,mark]=useState<ToggleKeys>({}),[locks,keep]=useState<ToggleKeys>({})
  const history=useRef({name:'',at:0})
  const [symbols,special]=useState(false)
  const keyboard=()=>ime.current?.focus({preventScroll:true})
  const close=()=>{show('');stage('')}
  function release(){mark({});keep({})}
  function edit(s=draft){
    release();ime.current?.blur();stage(s);show('edit')
  }
  function stash(s:string){
    saveDraft(s);close()
    toast(s?'草稿只保留到本次终端断开':'已清除草稿')
  }
  function open(s:string){
    if(s!=='keys')release()
    ime.current?.blur();show(s)
  }
  const {term,error,ready,started,size,returning,preview,feedback}=useTerminal(props,target,{
    font,palette,wide,blink,swipe,keyboard,paste:edit,read:()=>open('out'),resize:size=>style({...font,fontSize:size})
  })
  const active=ready&&!mini
  useEffect(()=>{
    if(active&&!panel&&!props.menuOpen&&!floating&&document.activeElement!==ime.current&&!document.querySelector('dialog[open]')){
      term.current?.focus()
    }
  },[active,panel,props.menuOpen,floating])
  useEffect(()=>{if(!ready)saveDraft('')},[ready])
  useEffect(()=>{
    if(!active){
      ime.current?.blur();release()
      if(panel!=='out')close()
    }
  },[active])
  useEffect(()=>{
    function inactive(){if(document.hidden){release();ime.current?.blur()}}
    document.addEventListener('visibilitychange',inactive)
    return ()=>document.removeEventListener('visibilitychange',inactive)
  },[])
  function toggle(k:keyof ToggleKeys){
    if(mods[k]&&!locks[k]&&history.current.name===k&&performance.now()-history.current.at<360)keep({...locks,[k]:true})
    else {mark({...mods,[k]:!mods[k]});keep({...locks,[k]:false})}
    history.current={name:k,at:performance.now()}
  }
  function press(name:string,hardware:string[]=[]){
    const t=term.current
    if(!active||!t||['Caps','Num','Pause','PrtSc'].includes(name))return
    if(modifiers.includes(name)){toggle(name as keyof ToggleKeys);return}
    const pair=name.split(' ')
    const combining=pair.length===2&&modifiers.includes(pair[0])
    const keys=combining?{[pair[0]]:true}:{...mods,...Object.fromEntries(hardware.map(k=>[k==='Win'?'Alt':k,true]))}
    t.input(terminalKey(combining?pair[1]:name,keys,t.modes.applicationCursorKeysMode,backspace),true)
    mark(locks)
  }
  function typeText(value:string){
    if(!active)return
    if(value.length>12||riskyPaste(value)){edit(value);return}
    let result='',keys=mods
    for(const c of value){result+=terminalKey(c,keys);keys=locks}
    term.current?.input(result,true);mark(locks)
  }
  function send(text:string,enter:boolean){
    if(!active||!term.current)return
    term.current.paste(text)
    if(enter)term.current.input('\r',true)
    if(initial===draft)saveDraft('')
    close()
  }
  const t=term.current
  const key=(k:string)=><Key key={k} name={k} press={press} disabled={!active} pressed={modifiers.includes(k)?!!mods[k as keyof ToggleKeys]:undefined} locked={locks[k as keyof ToggleKeys]}/>
  const reopen=()=>{if(started||props.cmd)open('reconnect');else props.reconnect()}
  const held=Object.values(mods).some(Boolean)
  return <>
    <div className="terminal-stage screen" style={{background:palettes[palette].colors.background}}>
      <div className="term-scroll" ref={target} aria-label="终端屏幕" onContextMenu={e=>e.preventDefault()}/>
      {watching&&started&&(ready&&t?<TerminalPreview terminal={t}/>:<div className="state">{props.finding?'正在重连…':'终端已断开'}</div>)}
      {!!preview&&<output className="font-preview">{preview}px</output>}
      {returning&&started&&<Button className="bottom-jump" icon={ArrowDownToLine} aria-label="回到底部" onClick={()=>t?.scrollToBottom()}/>}
      {!started&&<State loading={!error||props.finding} error={props.finding?'':error} retry={reopen}/>}
    </div>
    <Ime input={ime} send={typeText} active={type} press={press} paste={edit} disabled={!active}/>
    {!started&&previous&&<Button icon={ScrollText} onClick={()=>open('out')}>断线前输出</Button>}
    {started&&!ready&&<div className="remote-bar">
      <small role="status">{props.finding?'正在重新定位…':error}</small>
      <Button icon={ScrollText} onClick={()=>open('out')}>回看</Button>
      {!props.finding&&<Button icon={RefreshCw} onClick={reopen}>重连</Button>}
    </div>}
    {ready&&<div className={'remote-controls'+(top?' raised':'')}>
      {demo&&<small className="practice-caption" role="status">{feedback} · {size}</small>}
      {(!compact||typing||held||symbols)&&<div className="key-row shortcut-strip" key={symbols?'symbols':layout.keys.join()} role="group" aria-label="终端快捷键">
        {(symbols?symbolKeys:layout.strip).map(key)}
      </div>}
      <div className="console-dock">
        <DockButton icon={typing?KeyboardOff:Keyboard} label="键盘" title="屏幕键盘" pressed={typing} onClick={()=>typing?ime.current?.blur():keyboard()}/>
        <DockButton icon={Command} label="快捷键" title="全部快捷键" pressed={held} onClick={()=>open('keys')}/>
        <DockButton icon={Braces} label="符号" title="切换符号键" pressed={symbols} onClick={()=>special(!symbols)}/>
        <DockButton icon={SquarePen} label={draft?'草稿':'编辑'} title={draft?'编辑命令 · 有草稿':'编辑命令'} pressed={!!draft} onClick={()=>edit()}/>
        <DockButton icon={ScrollText} label="回看" title="回看输出" onClick={()=>open('out')}/>
        <DockButton icon={SlidersHorizontal} label="设置" title="终端设置" onClick={()=>open('settings')}/>
      </div>
    </div>}
    {panel==='edit'&&<Composer initial={initial} draft={draft} saveDraft={stash} node={props.node}
      bracketed={!!t?.modes.bracketedPasteMode} close={close} send={send}/>}
    {panel==='out'&&<Output close={close} previous={previous} started={started} read={()=>t?transcript(t.buffer.active):''} insert={active?edit:undefined}/>}
    {panel==='keys'&&<Sheet title="终端快捷键" onClose={close}>
      <div className="stack">
        <div className="key-grid">{[...modifiers,'Tab','Esc','空格','退格','回车',...arrows].map(key)}</div>
        <small>单击用于下一次输入，双击锁定，再按一次释放。</small>
        <div className="quick-chords">{Object.entries(shortcuts).map(([keys,name])=>
          <button key={keys} onClick={()=>{press(keys);close()}}><b>{keys.replace(' ','+')}</b> {name}</button>)}</div>
        <div className="key-grid">{navigation.map(key)}</div>
        <div className="key-grid functions">{functionKeys.map(key)}</div>
        <div className="key-grid functions">{symbolKeys.map(key)}</div>
      </div>
    </Sheet>}
    {panel==='layout'&&<KeyLayout layout={layout} back={()=>show('settings')} done={()=>{hide(false);special(false);close()}}/>}
    {panel==='settings'&&<Sheet title="终端设置" onClose={close}>
      <div className="stack">
        <Field label={'配色 · '+size}><Tabs value={palette} onChange={v=>change(v as keyof typeof palettes)}
          items={Object.entries(palettes).map(([value,p])=>({value,label:p.name}))}/></Field>
        <Field label={'字号 · '+font.fontSize+'px'} hint="也可双指捏合调节字号。"><input type="range" min="10" max="28" value={font.fontSize} onChange={e=>style({...font,fontSize:+e.target.value})}/></Field>
        <Toggle value={wide} change={fix}>至少 80 列，左右滑动查看</Toggle>
        <Toggle value={swipe} change={allowSwipe}>整行可见时，横滑移动光标</Toggle>
        <Orientation/>
        <Toggle value={top} change={move}>工具栏置顶</Toggle>
        <Toggle value={!compact} change={v=>hide(!v)}>显示快捷键栏</Toggle>
        <LayoutButton open={()=>show('layout')}/>
        <details className="term-details"><summary>字体与键盘</summary><div className="stack">
          <Field label="等宽字体"><input value={font.fontFamily} onChange={e=>style({...font,fontFamily:e.target.value})}/></Field>
          {([['lineHeight','行高',1,2,.1],['letterSpacing','字距',0,5,1]] as const).map(([k,text,min,max,step])=>
            <Field key={k} label={text+' · '+font[k]}><input type="range" min={min} max={max} step={step} value={font[k]} onChange={e=>style({...font,[k]:+e.target.value})}/></Field>)}
          <Toggle value={blink} change={flash}>光标闪烁</Toggle>
          <Toggle value={backspace} change={erase}>退格发送 Ctrl+H</Toggle>
        </div></details>
        <div className="actions">
          <Button onClick={()=>{style(monospace);change('dark');fix(false);move(false);hide(false);erase(false);flash(true);allowSwipe(true);layout.reset()}}>恢复默认</Button>
          <Button icon={RefreshCw} onClick={reopen}>重新连接</Button>
        </div>
      </div>
    </Sheet>}
    {panel==='reconnect'&&<Sheet title={props.cmd?'重新启动维护任务？':'重新连接终端？'} onClose={close} footer={<>
      <Button onClick={close}>取消</Button><Button variant="danger" onClick={props.reconnect}>{props.cmd?'重新启动':'重新连接'}</Button></>}>
      <p>{props.cmd?'这会再次请求启动'+(props.cmd==='upgrade'?'系统升级':'Ceph 安装')+'。请先核对上个任务的状态。':'会新建终端并清空当前回看内容。前台进程可能会随旧连接结束。'}</p>
    </Sheet>}
  </>
}
