import {useEffect,useRef,useState,type PointerEvent} from 'react'
import {
  ArrowDown,ArrowUp,ChevronDown,ChevronUp,Clipboard,Command,Copy,Hand,Keyboard,KeyboardOff,Lock,Mouse,MousePointer2,
  PanelBottomClose,PanelBottomOpen,RefreshCw,Scan,SlidersHorizontal,Touchpad,Unlock
} from 'lucide-react'
import type RFB from '@novnc/novnc'
import {api,useApp,usePreference} from '../core'
import {Button,Field,Group,Row,Sheet,State,Tabs} from '../ui'
import {useFrame} from '../Floating'
import {modes,modifiers,sessionName} from '../consoleModel'
import {Channel} from './channel'
import {attachSurface,type ViewInfo} from './surface'
import {clamp,type PointerMode} from './geometry'
import {arrows,cleanText,combinations,functionKeys,keyEvent,navigation,riskyPaste,shortcut,symbol,type SendKey} from './keys'
import {copyConsoleText,DockButton,Ime,Key,Orientation,PasteButton,Toggle} from './Controls'
import {KeyLayout,LayoutButton,useKeyLayout} from './KeyLayout'

const inputs={pad:'触控板',touch:'直接触摸',pan:'移动画面'}
const hints={
  pad:'单指移动，轻点左键，长按或双指轻点右键。双击后按住拖动，双指上下或左右滚动。',
  touch:'轻点目标，按住滑动拖拽，长按松开点右键。双指平移或捏合缩放。',
  pan:'单指移动画面，双指捏合缩放。触摸画面不会点击远端。'
}
const qualities={low:{name:'省流量',quality:3,compression:6},normal:{name:'均衡',quality:6,compression:2},high:{name:'清晰',quality:9,compression:1}}
type Props={
  base:string,node:boolean,clipboard:boolean,cmd?:string,opts?:string,menuOpen:boolean,
  reconnect:()=>void,locate:()=>void,finding:boolean
}
type Modifiers=Record<string,'once'|'locked'>
export function Desktop({base,node,clipboard,cmd,opts,reconnect,locate,finding,menuOpen}:Props){
  const {demo}=useApp()
  const {mini,floating,full,session,peer,preview}=useFrame()
  const layout=useKeyLayout('vnc')
  const container=useRef<HTMLDivElement>(null),cursor=useRef<HTMLDivElement>(null),ime=useRef<HTMLInputElement>(null)
  const client=useRef<RFB|null>(null),surface=useRef<ReturnType<typeof attachSurface>|null>(null)
  const [error,fail]=useState(''),[ready,online]=useState(false),[panel,show]=useState('')
  const [stage,setStage]=useState('启动图形控制台')
  const [feedback,report]=useState('离线练习 · 双指捏合缩放')
  const [info,update]=useState<ViewInfo>({width:0,height:0,scale:100,drag:false,remote:false})
  const [received,receive]=useState(''),[outgoing,edit]=useState(''),[notice,warn]=useState('')
  const [confirm,check]=useState(false),[remaining,progress]=useState(0)
  const [zoom,setZoom]=usePreference<keyof typeof modes>('console.scale','fit')
  const [quality,setQuality]=usePreference<keyof typeof qualities>('console.quality','normal')
  const [mode,setMode]=usePreference<PointerMode>('console.pointer','pad')
  const [speed,adjust]=usePreference('console.speed',1),[visible,display]=usePreference('console.cursor',true)
  const [split,divide]=usePreference('console.split',true),[lens,magnify]=usePreference('console.lens',true)
  const [ratio,saveRatio]=usePreference('console.ratio',.48)
  const divider=useRef({y:0,start:0,height:0,moved:false})
  const [readonly,view]=usePreference('console.readOnly',false),[top,move]=usePreference('console.top',false)
  const [compact,hide]=usePreference('console.compact',false),[typing,type]=useState(false)
  const [held,mark]=useState<Modifiers>({}),mods=useRef<Modifiers>({})
  const previous=useRef({time:0,key:''})
  const pending=useRef(0)
  const settings={mode,readOnly:readonly,showCursor:visible,speed,lens,ratio,preview,floating,split:split&&!floating&&!full&&!info.remote}
  const send:SendKey=(sym,code,down)=>client.current?.sendKey(sym,code,down)
  function release(all=true){
    const next={...mods.current}
    let changed=false
    for(const k of Object.keys(next).reverse()){
      if(!all&&next[k]==='locked')continue
      send(...modifiers[k],false);delete next[k];changed=true
    }
    if(changed)mark(mods.current=next)
  }
  function stopText(){
    clearTimeout(pending.current);progress(0)
  }
  function releaseAll(){
    stopText()
    surface.current?.pointer.cancel()
    release()
    client.current?.blur()
    ime.current?.blur()
  }
  function toggle(k:string){
    const next={...mods.current}
    if(next[k]){
      if(next[k]==='once'&&previous.current.key===k&&performance.now()-previous.current.time<360)next[k]='locked'
      else {send(...modifiers[k],false);delete next[k]}
    }else{next[k]='once';send(...modifiers[k],true)}
    previous.current={time:performance.now(),key:k}
    mark(mods.current=next)
  }
  function press(k:string,hardware:string[]=[]){
    if(!ready||mini||readonly||remaining)return
    if(modifiers[k]){toggle(k);return}
    if(hardware.length)shortcut([...hardware.filter(m=>!mods.current[m]),k],send)
    else keyEvent(k,send)
    release(false)
  }
  function chord(keys:string[]){
    if(!ready||mini||readonly||remaining)return
    release()
    if(keys.join('+')==='Ctrl+Alt+Del')client.current?.sendCtrlAltDel()
    else shortcut(keys,send)
    show('')
  }
  function paste(value:string){
    releaseAll()
    warn('');check(false);edit(value);show('clipboard')
  }
  function text(value:string){
    if(!ready||mini||readonly||remaining)return
    if(value.length>16||riskyPaste(value)){paste(value);return}
    for(const c of value){send(symbol(c));release(false)}
  }
  function typeText(){
    const chars=Array.from(cleanText(outgoing))
    if(!ready||mini||readonly||!chars.length||chars.length>2048)return
    if((riskyPaste(outgoing)||outgoing!==cleanText(outgoing))&&!confirm){check(true);return}
    releaseAll();show('');edit('')
    let index=0
    const batch=()=>{
      if(!client.current||client.current.viewOnly)return
      for(let i=0;i<6&&index<chars.length;i++)send(symbol(chars[index++]))
      progress(chars.length-index)
      if(index<chars.length)pending.current=window.setTimeout(batch,70)
    }
    batch()
  }
  function reset(mode:keyof typeof modes){
    // A request to resize this guest must never carry over to another connection.
    if(mode!=='remote'&&!floating)setZoom(mode)
    surface.current?.pointer.reset(mode)
  }
  function dragDivider(e:PointerEvent<HTMLButtonElement>){
    const d=divider.current
    if(!e.currentTarget.hasPointerCapture(e.pointerId)||!d.height)return
    const dy=e.clientY-d.y
    if(!d.moved&&Math.abs(dy)<5)return
    d.moved=true
    const next=clamp((d.start+dy)/d.height,.15,.85)
    surface.current?.setRatio(next)
    if(e.type==='pointerup')saveRatio(next)
  }
  function openPanel(key:string){
    if(key!=='keys'){releaseAll();warn('');check(false)}
    show(key)
  }
  function close(){
    if(panel==='clipboard')edit('')
    show('')
  }
  useEffect(()=>{
    if(!ready)return
    const rfb=client.current!
    if(mini)releaseAll()
    const viewOnly=readonly||mini
    surface.current?.configure({...settings,readOnly:viewOnly})
    if(rfb.viewOnly!==viewOnly)rfb.viewOnly=viewOnly
    const resize=info.remote&&!mini&&!readonly&&!typing&&!floating
    if(rfb.resizeSession!==resize)rfb.resizeSession=resize
    rfb.qualityLevel=qualities[quality].quality
    rfb.compressionLevel=qualities[quality].compression
  },[ready,mode,readonly,speed,visible,quality,info.remote,mini,split,lens,ratio,full,floating,typing,preview])
  useEffect(()=>{
    if(ready&&!panel&&!menuOpen&&!mini&&!floating&&!readonly&&document.activeElement!==ime.current&&!document.querySelector('dialog[open]')){
      client.current?.focus({preventScroll:true})
    }
  },[ready,mini,floating,readonly,panel,menuOpen])
  useEffect(()=>{
    const target=container.current!,socket=new Channel()
    let closed=false,connected=false,lostOnce=false,timeout=0
    function waitFor(label:string,seconds:number,message:string){
      clearTimeout(timeout)
      setStage(label)
      timeout=window.setTimeout(()=>lost(message),seconds*1000)
    }
    function lost(message=''){
      if(closed||lostOnce)return
      lostOnce=true;clearTimeout(timeout);releaseAll()
      online(false);show('');fail(message||(connected?'会话已关闭':'图形控制台连接失败'))
      socket.close()
      if(connected&&!node&&!demo)locate()
    }
    async function start(){
      waitFor('启动图形控制台',10,'noVNC 启动超时，请更新 Android 系统 WebView 后重试')
      const {default:Client}=await import('@novnc/novnc')
      if(closed||lostOnce)return
      if(!demo)waitFor('申请控制台票据',25,'申请控制台票据超时，请检查节点任务')
      const proxy=demo?{}:await api(base+(node?'/vncshell':'/vncproxy'),'POST',{websocket:1,cmd,'cmd-opts':opts})
      if(closed||lostOnce)return
      if(!demo&&(!proxy?.ticket||!proxy.port))throw Error('PVE 未返回图形控制台票据或端口')
      const rfb=client.current=new Client(target,socket,{credentials:{password:proxy.password||proxy.ticket||'',username:proxy.user}})
      rfb.background='#101419'
      rfb.focusOnClick=false
      rfb.viewOnly=readonly
      rfb.addEventListener('connect',()=>{
        if(closed||lostOnce)return
        try{
          surface.current=attachSurface(target,cursor.current!,socket,update,()=>release(false),()=>{
            if(document.activeElement!==ime.current)rfb.focus({preventScroll:true})
          },settings,zoom==='clip'?'clip':'fit')
        }catch{return lost('无法初始化远程画面，请检查 Android 系统 WebView')}
        clearTimeout(timeout)
        connected=true
        online(true)
      })
      rfb.addEventListener('disconnect',()=>lost(socket.failure))
      rfb.addEventListener('credentialsrequired',()=>lost('控制台凭据已失效'))
      rfb.addEventListener('securityfailure',()=>lost('控制台认证失败'))
      rfb.addEventListener('clipboard',e=>{if(!closed)receive((e as CustomEvent).detail.text)})
      if(demo){
        const {practiceDesktop}=await import('./practice')
        if(!closed&&!lostOnce)practiceDesktop(socket,report)
      }else{
        waitFor('连接图形通道',20,'图形通道连接超时，请检查 PVE 的 WebSocket 连接')
        socket.onTransportOpen=()=>waitFor('协商桌面连接',20,'VNC 握手超时，请检查实例的显示设备及运行状态')
        await socket.connect(base+'/vncwebsocket',{port:proxy.port,vncticket:proxy.ticket})
      }
    }
    const background=()=>{if(document.hidden)releaseAll()}
    const modalFocus=(e:FocusEvent)=>{
      const modal=e.target instanceof Element?e.target.closest('dialog'):null
      if(modal&&!modal.querySelector('.key-grid'))releaseAll()
    }
    const hardware=()=>queueMicrotask(()=>release(false))
    target.addEventListener('keyup',hardware,true)
    window.addEventListener('blur',releaseAll)
    document.addEventListener('focusin',modalFocus)
    document.addEventListener('visibilitychange',background)
    start().catch(e=>lost(e.message))
    return ()=>{
      closed=true;clearTimeout(timeout)
      window.removeEventListener('blur',releaseAll)
      document.removeEventListener('focusin',modalFocus)
      document.removeEventListener('visibilitychange',background)
      target.removeEventListener('keyup',hardware,true)
      releaseAll()
      surface.current?.dispose();surface.current=null
      client.current?.disconnect();client.current=null
      socket.close();target.replaceChildren()
    }
  },[base,node,cmd,opts,demo])

  const pointer=surface.current?.pointer
  const key=(name:string)=><Key key={name} name={name} press={press} disabled={mini} pressed={modifiers[name]?!!held[name]:undefined} locked={held[name]==='locked'}/>
  const keysActive=!!Object.keys(held).length
  const sendText=cleanText(outgoing)
  const pad=mode==='pad'&&!readonly&&!typing
  return <>
    {!ready&&<State error={finding?'':error} loading={finding?'重新定位实例':!error&&stage} retry={reconnect}/>}
    <div className="screen vnc-screen" aria-label="远程桌面" role="group" hidden={!ready} onContextMenu={e=>e.preventDefault()}>
      <div ref={container} className="vnc-surface"/>
      <div ref={cursor} hidden className={'vnc-cursor'+(info.drag?' dragging':'')}><MousePointer2 size={24}/></div>
      <div className="touch-zone" hidden>
        <button type="button" className="pad-divider" aria-label="调整触控板高度" onPointerDown={e=>{
          if(!e.isPrimary||!pointer)return
          e.currentTarget.setPointerCapture(e.pointerId)
          divider.current={y:e.clientY,start:pointer.box.height,height:container.current!.parentElement!.clientHeight,moved:false}
        }} onPointerMove={dragDivider} onPointerUp={dragDivider} onPointerCancel={()=>surface.current?.setRatio(ratio)}
          onClick={e=>{if(!divider.current.moved||!e.detail)saveRatio(ratio>.6 ? .48 : .72)}}/>
        <span><Touchpad size={29}/>触控板<small>轻点左键 · 长按右键</small></span>
        <div className="scroll-strip"><ChevronUp size={18}/><i/><ChevronDown size={18}/></div>
      </div>
      <div className="pointer-lens" hidden><canvas width="264" height="144"/><i/></div>
    </div>
    <Ime input={ime} send={text} press={press} active={type} paste={paste} disabled={!ready||mini||readonly||!!remaining}/>
    {ready&&<div className={'remote-controls'+(top?' raised':'')}>
      {demo&&<small className="practice-caption" role="status">{feedback}</small>}
      {!!remaining?<button className="remote-notice" onClick={stopText}>停止输入 · 还剩 {remaining} 字符</button>:
        readonly?<button className="remote-notice" onClick={()=>openPanel('settings')}><Lock size={15}/> 仅查看</button>:
        (!compact||typing||keysActive||info.drag)&&<div key={pad&&!keysActive?'mouse':layout.keys.join()} className={'key-row'+(pad&&!keysActive?'':' shortcut-strip')} role="group" aria-label={pad&&!keysActive?'鼠标按键':'快捷按键'}>
          {pad&&!keysActive?<MouseKeys drag={info.drag} click={mask=>pointer?.click(mask)} toggle={()=>pointer?.toggleDrag()} wheel={n=>pointer?.wheel(n)}/>:
            layout.strip.map(key)}
        </div>}
      <div className="console-dock">
        {!readonly&&<>
          <DockButton icon={typing?KeyboardOff:Keyboard} label="键盘" title="屏幕键盘" pressed={typing} disabled={!!remaining}
            onClick={()=>{if(typing)ime.current?.blur();else ime.current?.focus({preventScroll:true})}}/>
          <DockButton icon={Command} label="组合键" pressed={keysActive} disabled={!!remaining} onClick={()=>openPanel('keys')}/>
        </>}
        <DockButton icon={readonly||mode==='pan'?Hand:mode==='pad'?Touchpad:MousePointer2}
          label={readonly||mode==='pan'?'平移':mode==='touch'?'触摸':'触控板'} title={'操作方式 · '+(readonly?'仅查看':inputs[mode])} onClick={()=>openPanel('pointer')}/>
        <DockButton icon={Scan} label={info.scale+'%'} title={'画面缩放 · '+info.scale+'%'} onClick={()=>openPanel('zoom')}/>
        {!readonly&&<DockButton icon={Clipboard} label="文本" title="文本与剪贴板" disabled={!!remaining} onClick={()=>openPanel('clipboard')}/>}
        <DockButton icon={SlidersHorizontal} label="设置" title="会话设置" onClick={()=>openPanel('settings')}/>
      </div>
    </div>}

    {panel==='pointer'&&<Sheet title="操作方式" onClose={close}>
      <div className="stack">
        {readonly?<p>仅查看时可平移和缩放画面。</p>:<>
          <Group>{(Object.keys(inputs) as PointerMode[]).map(m=>
            <Row key={m} title={inputs[m]} sub={hints[m]} end={mode===m?'当前':null} onClick={()=>{setMode(m);hide(false);close()}}/>)}</Group>
          {mode==='pad'&&<Field label={'指针速度 · '+speed.toFixed(1)+'×'}><input type="range" min=".4" max="2.5" step=".1" value={speed} onChange={e=>adjust(+e.target.value)}/></Field>}
          {mode==='pad'&&<>
            <Toggle value={split} change={divide}>竖屏留白处显示触控板</Toggle>
            <Toggle value={lens} change={magnify}>移动时放大指针附近</Toggle>
          </>}
          {mode==='touch'&&<Toggle value={visible} change={display}>显示本地指针</Toggle>}
          {mode!=='pan'&&<div className="key-row"><MouseKeys drag={false} click={mask=>pointer?.click(mask)} toggle={()=>{setMode('pad');pointer?.configure('pad',false);pointer?.toggleDrag();close()}} wheel={n=>pointer?.wheel(n)}/></div>}
        </>}
        <Button icon={compact?PanelBottomOpen:PanelBottomClose} onClick={()=>{hide(!compact);close()}}>{compact?'展开按键栏':'收起按键栏'}</Button>
      </div>
    </Sheet>}
    {panel==='zoom'&&<Sheet title="画面缩放" onClose={close}>
      <div className="stack">
        <Field label={info.width+' × '+info.height+' · '+info.scale+'%'} hint="双指捏合可随时调整本地缩放。">
          <input type="range" min="1" max={Math.max(info.scale,400)} step="1" value={info.scale} onChange={e=>pointer?.zoom(+e.target.value/100)}/>
        </Field>
        <Group>{(Object.keys(modes) as (keyof typeof modes)[]).filter(m=>m!=='remote'||!readonly&&!floating).map(m=>
          <Row key={m} title={modes[m]} sub={m==='remote'?'仅本次连接，会改变远端显示尺寸':m==='clip'?'1:1 · 可局部查看':'完整显示桌面'} end={pointer?.display===m?'当前':null} onClick={()=>{reset(m);close()}}/>)}</Group>
        <Orientation/>
      </div>
    </Sheet>}
    {panel==='keys'&&<Sheet title="组合键" onClose={close}>
      <div className="stack">
        <div className="key-grid">{Object.keys(modifiers).map(key)}</div>
        <small>单击用于下一次输入，双击锁定，再按一次释放。</small>
        <div className="quick-chords">{combinations.map(keys=><button key={keys.join()} onClick={()=>chord(keys)}>{keys.join(' + ')}</button>)}</div>
        <div className="key-grid">{['Esc','Tab','退格','回车',...arrows,...navigation,'空格','Caps','Num','PrtSc','Pause'].map(key)}</div>
        <div className="key-grid functions">{functionKeys.map(key)}</div>
        <div className="actions"><Button icon={Unlock} onClick={()=>release()}>释放按键</Button>
          <Button variant="primary" onClick={()=>{close();requestAnimationFrame(()=>ime.current?.focus({preventScroll:true}))}}>继续输入</Button></div>
      </div>
    </Sheet>}
    {panel==='clipboard'&&confirm&&<Sheet title="核对逐字输入" onClose={()=>check(false)} footer={<>
      <Button onClick={()=>check(false)}>返回编辑</Button><Button variant="danger" onClick={typeText}>确认逐字输入</Button>
    </>}>
      <div className="stack command-check">
        <strong>{sessionName(session)}</strong>
        <pre dir="ltr">{sendText.replaceAll('\t','⇥').replaceAll('\n','↵\n')}</pre>
        <p className="danger-text">↵ 会发送回车，⇥ 会按下 Tab，可能执行命令或切换焦点。</p>
        {sendText!==outgoing&&<small>已忽略不可见控制字符。</small>}
      </div>
    </Sheet>}
    {panel==='clipboard'&&!confirm&&<Sheet title="文本与剪贴板" onClose={close}>
      <div className="stack">
        {peer&&<small>{sessionName(session)}</small>}
        <Field label="发送文本" hint={clipboard?'写入剪贴板后，在远端应用中粘贴。':'未启用 VNC 剪贴板，可逐字输入。非英文字符取决于远端键盘。'}>
          <textarea rows={4} autoCapitalize="off" autoCorrect="off" spellCheck={false} autoComplete="off" value={outgoing} onChange={e=>{edit(e.target.value);check(false);warn('')}}/>
        </Field>
        <PasteButton onText={paste} onError={warn}/>
        {notice&&<small role="status">{notice}</small>}
        {sendText!==outgoing&&<small>逐字输入会忽略不可见控制字符。</small>}
        {clipboard&&/[^\x00-\xff]/.test(outgoing)&&<small>未协商扩展剪贴板时，中文等字符可能被替换为问号。建议先发送一小段。</small>}
        {clipboard&&outgoing.length>65536&&<small role="alert">剪贴板每次最多 65,536 个字符，请分段发送。</small>}
        <div className="actions">
          <Button disabled={!sendText||sendText.length>2048} onClick={typeText}>逐字输入</Button>
          {clipboard&&<Button variant="primary" disabled={!outgoing||outgoing.length>65536} onClick={()=>{client.current?.clipboardPasteFrom(outgoing);edit('');warn('已发送至远端剪贴板')}}>写入远端剪贴板</Button>}
        </div>
        {sendText.length>2048&&<small>逐字输入每次最多 2,048 个字符，请分段输入。</small>}
        {clipboard&&<>
          <Field label="远端剪贴板"><textarea readOnly rows={3} value={received} placeholder="等待远端复制" onFocus={e=>e.currentTarget.select()}/></Field>
          <Button disabled={!received} icon={Copy} onClick={async()=>{try{await copyConsoleText(received);warn('已复制到手机')}catch(e){warn((e as Error).message||'请长按远端文本复制')}}}>复制到手机</Button>
        </>}
      </div>
    </Sheet>}
    {panel==='layout'&&<KeyLayout layout={layout} back={()=>show('settings')} done={()=>{hide(false);close()}}/>}
    {panel==='settings'&&<Sheet title="会话设置" onClose={close}>
      <div className="stack">
        <Toggle value={readonly} change={v=>{releaseAll();view(v)}}>仅查看，禁止键鼠输入</Toggle>
        <Field label="画质"><Tabs value={quality} items={Object.entries(qualities).map(([value,q])=>({value,label:q.name}))} onChange={v=>setQuality(v as keyof typeof qualities)}/></Field>
        <Orientation/>
        <Toggle value={top} change={move}>工具栏置顶</Toggle>
        <Toggle value={!compact} change={v=>hide(!v)}>显示按键栏</Toggle>
        <LayoutButton open={()=>show('layout')}/>
        <div className="actions"><Button onClick={()=>{reset('fit');setMode('pad');adjust(1);display(true);divide(true);saveRatio(.48);magnify(true);move(false);hide(false);setQuality('normal');layout.reset()}}>恢复默认显示</Button>
          <Button icon={RefreshCw} onClick={()=>{close();reconnect()}}>重新连接</Button></div>
      </div>
    </Sheet>}
  </>
}

function MouseKeys({drag,click,toggle,wheel}:{drag:boolean,click:(button:number)=>void,toggle:()=>void,wheel:(amount:number)=>void}){
  return <>
    <button className="remote-key" onClick={()=>click(1)}>左键</button>
    <button className="remote-key" aria-pressed={drag} onClick={toggle}>{drag?'松开':'拖动'}</button>
    <button className="remote-key" onClick={()=>click(4)}>右键</button>
    <button className="remote-key" aria-label="中键" onClick={()=>click(2)}><Mouse size={18}/></button>
    <button className="remote-key" aria-label="向上滚动" onClick={()=>wheel(-1)}><ArrowUp size={18}/></button>
    <button className="remote-key" aria-label="向下滚动" onClick={()=>wheel(1)}><ArrowDown size={18}/></button>
  </>
}
