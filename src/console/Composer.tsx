import {useRef,useState} from 'react'
import {ArrowRight,Bookmark,CornerDownLeft,NotebookPen,Trash2,Undo2} from 'lucide-react'
import {useApp,usePreference} from '../core'
import {useFrame} from '../Floating'
import {sessionName} from '../consoleModel'
import {Button,Sheet} from '../ui'
import {Key,PasteButton} from './Controls'
import {moveCaret,prepareCommand,symbolKeys} from './terminal'

export const generalCommands=['pwd','ls -lah','df -h','free -h','uptime','ip -br addr','uname -a','journalctl -n 50 --no-pager']
const nodeCommands=['pveversion -v','qm list','pct list','pvesm status']
type ComposeProps={initial:string,node:boolean,close:()=>void,send:(s:string,enter:boolean)=>void,bracketed:boolean,
  draft:string,saveDraft:(text:string)=>void}
export function Composer({initial,node,close,send,bracketed,draft,saveDraft}:ComposeProps){
  const {profile}=useApp()
  const {session,peer}=useFrame()
  const [value,edit]=useState(initial),[confirm,ask]=useState<'send'|'enter'|'save'|''>('')
  const [error,fail]=useState('')
  const [undo,remember]=useState('')
  const [clips,store]=usePreference<string[]>('console.clips.'+profile.id,[])
  const field=useRef<HTMLTextAreaElement>(null)
  const cmd=prepareCommand(value)
  const safe=cmd.value.length<=65536&&!!cmd.value
  function change(s:string){edit(s);ask('');fail('');remember('')}
  function replace(s:string){
    if(s===value)return
    change(s);remember(value)
  }
  function move(key:string){
    const el=field.current
    if(!el)return
    const pos=moveCaret(el.value,el.selectionStart,el.selectionEnd,key==='←')
    el.focus();el.setSelectionRange(pos,pos)
  }
  function add(s:string){
    if(!field.current)return
    const el=field.current!,from=el.selectionStart,to=el.selectionEnd
    change(value.slice(0,from)+s+value.slice(to))
    el.focus()
    requestAnimationFrame(()=>el.setSelectionRange(from+s.length,from+s.length))
  }
  function submit(enter:boolean){
    if(!safe)return
    const action=enter?'enter':'send'
    if((cmd.multiple||cmd.removed)&&confirm!==action){ask(action);return}
    send(cmd.value,enter)
  }
  function bookmark(){
    if(!safe)return
    if(confirm!=='save'){ask('save');return}
    try{store([cmd.value,...clips]);ask('')}catch{fail('手机存储空间不足')}
  }
  const pinned=clips.includes(cmd.value)
  const saved=!!draft&&draft===value
  const back=()=>{ask('');fail('')}
  if(confirm)return <Sheet key="review" title={confirm==='save'?'收藏命令？':'核对发送内容'} onClose={back} footer={<>
    <Button onClick={back}>返回编辑</Button>
    {confirm==='save'?<Button variant="primary" onClick={bookmark}>确认保存</Button>:
      <Button variant="danger" onClick={()=>submit(confirm==='enter')}>{confirm==='enter'?'确认执行':'确认发送'}</Button>}
  </>}>
    <div className="command-check stack">
      <strong>{confirm==='save'?profile.name:sessionName(session)}</strong>
      <pre dir="ltr">{cmd.value.replaceAll('\t','⇥')}</pre>
      {confirm==='save'?<p>命令会以明文保存在这台手机，勿保存密码或令牌。</p>:<>
        <small>{cmd.lines} 行 · {confirm==='enter'?'最后附加回车':'末尾不加回车'}{cmd.value.includes('\t')?' · ⇥ 代表 Tab':''}</small>
        {cmd.removed&&<small>已过滤不可见控制字符。</small>}
        {cmd.multiple&&<p className="danger-text">换行或 Tab 可能执行命令或触发补全。</p>}
      </>}
      {error&&<small role="alert" className="danger-text">{error}</small>}
    </div>
  </Sheet>
  return <Sheet key="edit" title="编辑命令" onClose={close} footer={<>
    <Button icon={ArrowRight} disabled={!safe} onClick={()=>submit(false)}>{cmd.multiple?'发送文本':'仅输入'}</Button>
    <Button variant="primary" icon={CornerDownLeft} disabled={!safe} onClick={()=>submit(true)}>输入并回车</Button>
  </>}>
    <div className="composer">
      {peer&&<small>{sessionName(session)}</small>}
      <textarea aria-label="待发送内容" ref={field} rows={4} value={value} placeholder="输入或粘贴命令" autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} onChange={e=>change(e.target.value)}/>
      <div className="key-row" role="group" aria-label="编辑区按键">
        <Key name="←" press={move}/><Key name="→" press={move}/>
        {symbolKeys.map(k=><button key={k} className="remote-key" type="button" onMouseDown={e=>e.preventDefault()} onClick={()=>add(k)}>{k}</button>)}
      </div>
      {undo&&<Button variant="plain" icon={Undo2} onClick={()=>change(undo)}>撤销替换</Button>}
      {cmd.trimmed&&<small>已忽略末尾换行。需要回车时选「输入并回车」。</small>}
      {cmd.removed&&<small>已过滤不可见控制字符。</small>}
      {cmd.multiple&&<small>{cmd.lines} 行 · {bracketed?'终端已启用括号粘贴。':'换行或 Tab 可能执行命令或触发补全。'}</small>}
      {cmd.value.length>65536&&<small role="alert">文本较长，请分段粘贴。</small>}
      <div className="actions composer-actions">
        <PasteButton onText={add} onError={fail}/>
        <Button icon={saved?Trash2:NotebookPen} disabled={!value||value.length>65536}
          onClick={()=>saveDraft(saved?'':value)}>{saved?'清除草稿':draft?'替换草稿':'暂存'}</Button>
        {pinned?<Button icon={Trash2} onClick={()=>store(clips.filter(s=>s!==cmd.value))}>移除收藏</Button>:
          <Button icon={Bookmark} disabled={!safe||clips.length>=32||cmd.value.length>2048} onClick={bookmark}>收藏</Button>}
      </div>
      {error&&<small role="alert" className="danger-text">{error}</small>}
      {clips.length>0&&<><b>本机收藏</b><div className="command-list">
        {clips.map((s,i)=><button key={i} onClick={()=>replace(s)}>{s}</button>)}
      </div></>}
      <b>常用命令</b>
      <div className="command-list">
        {[...(node?nodeCommands:[]),...generalCommands].map(s=><button key={s} onClick={()=>replace(s)}>{s}</button>)}
      </div>
    </div>
  </Sheet>
}
